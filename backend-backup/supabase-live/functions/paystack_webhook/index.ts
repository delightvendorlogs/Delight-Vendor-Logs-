import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function verifySignature(
  body: string,
  signature: string,
  secret: string,
): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );

  const expected = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(body),
  );

  const hex = Array.from(new Uint8Array(expected))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  if (!/^[a-f0-9]{128}$/i.test(signature.trim())) return false;

  const supplied = signature.trim().toLowerCase();
  const calculated = hex.toLowerCase();

  let difference = 0;

  for (let i = 0; i < calculated.length; i++) {
    difference |= calculated.charCodeAt(i) ^ supplied.charCodeAt(i);
  }

  return difference === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return jsonResponse(
      { success: false, error: "Method not allowed" },
      405,
    );
  }

  try {
    const secret = Deno.env.get("PAYSTACK_SECRET_KEY");

    if (!secret) {
      console.error("PAYSTACK_SECRET_KEY is missing");
      return jsonResponse({ success: false }, 500);
    }

    // Read the original body once. Do not modify it before checking
    // the Paystack signature or forwarding it to the new webhook.
    const rawBody = await req.text();
    const signature = req.headers.get("x-paystack-signature") ?? "";

    if (!(await verifySignature(rawBody, signature, secret))) {
      return jsonResponse(
        { success: false, error: "Invalid signature" },
        401,
      );
    }

    let payload: any;

    try {
      payload = JSON.parse(rawBody);
    } catch {
      return jsonResponse(
        { success: false, error: "Invalid JSON" },
        400,
      );
    }

    // Ignore other Paystack event types.
    if (payload.event !== "charge.success") {
      return jsonResponse({
        success: true,
        message: "Event ignored",
      });
    }

    const data = payload.data;
    const reference = data?.reference;

    if (
      typeof reference !== "string" ||
      !reference ||
      data?.status !== "success" ||
      !Number.isSafeInteger(data?.amount) ||
      data.amount <= 0
    ) {
      console.error("Invalid Paystack payment data");
      return jsonResponse(
        { success: false, error: "Invalid payment data" },
        400,
      );
    }

    // Delight Vendor Logs: use the same atomic, idempotent database credit
    // routine as the customer-return verification function. This prevents a
    // webhook retry from crediting the wallet twice if transaction logging fails.
    const metadata = data?.metadata;
    if (metadata?.site === "delightvendorlog" || metadata?.wallet_type === "logs") {
      const logsUserId = metadata?.user_id;
      const validUuid = typeof logsUserId === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(logsUserId);
      const validReference = /^DVL-[0-9a-f-]{36}$/i.test(reference);
      if (
        !validUuid ||
        !validReference ||
        data?.currency !== "NGN" ||
        metadata?.purpose !== "wallet_funding" ||
        metadata?.wallet_type !== "logs" ||
        metadata?.site !== "delightvendorlog" ||
        data.amount % 100 !== 0
      ) {
        console.error("Logs Paystack webhook metadata or payment details did not match");
        return jsonResponse({ success: false, error: "Invalid Logs wallet payment metadata" }, 400);
      }

      const logsSupabaseUrl = Deno.env.get("SUPABASE_URL");
      const logsServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!logsSupabaseUrl || !logsServiceRoleKey) {
        console.error("Logs webhook Supabase configuration is incomplete");
        return jsonResponse({ success: false }, 500);
      }

      const logsSupabase = createClient(logsSupabaseUrl, logsServiceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: creditResult, error: creditError } = await logsSupabase.rpc(
        "process_logs_paystack_wallet_deposit",
        {
          p_user_id: logsUserId,
          p_amount: data.amount / 100,
          p_reference: reference,
        },
      );

      if (creditError || !creditResult?.success) {
        console.error("Logs wallet webhook credit failed:", creditError?.message || "Unexpected RPC response");
        return jsonResponse({ success: false, error: "Logs wallet credit needs retry" }, 500);
      }

      return jsonResponse({
        success: true,
        already_processed: creditResult.already_processed === true,
        message: creditResult.already_processed ? "Logs payment already credited" : "Logs wallet credited successfully",
      });
    }

    // OLD SITE: retain the existing wallet-crediting flow unchanged.
    const userId = data?.metadata?.user_id;

    if (typeof userId !== "string" || !userId) {
      console.error("Old-site payment is missing metadata.user_id");
      return jsonResponse(
        { success: false, error: "Missing user ID" },
        400,
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Old-project Supabase configuration is incomplete");
      return jsonResponse({ success: false }, 500);
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Check whether this reference has already been processed.
    const { data: existing, error: existingError } = await supabase
      .from("transactions")
      .select("id")
      .eq("reference", reference)
      .maybeSingle();

    if (existingError) {
      console.error("Old transaction lookup failed:", existingError.message);
      return jsonResponse(
        { success: false, error: "Transaction lookup failed" },
        500,
      );
    }

    if (existing) {
      return jsonResponse({
        success: true,
        message: "Payment already processed",
      });
    }

    const { data: wallet, error: walletError } = await supabase
      .from("wallet")
      .select("balance")
      .eq("user-id", userId)
      .maybeSingle();

    if (walletError) {
      console.error("Old wallet lookup failed:", walletError.message);
      return jsonResponse(
        { success: false, error: "Wallet lookup failed" },
        500,
      );
    }

    if (!wallet) {
      console.error("Old wallet not found for user:", userId);
      return jsonResponse(
        { success: false, error: "Wallet not found" },
        500,
      );
    }

    const paidAmount = data.amount / 100;
    const newBalance = Number(wallet.balance || 0) + paidAmount;

    if (!Number.isFinite(newBalance)) {
      return jsonResponse(
        { success: false, error: "Invalid wallet balance" },
        500,
      );
    }

    const { error: updateError } = await supabase
      .from("wallet")
      .update({ balance: newBalance })
      .eq("user-id", userId);

    if (updateError) {
      console.error("Old wallet update failed:", updateError.message);
      return jsonResponse(
        { success: false, error: "Wallet update failed" },
        500,
      );
    }

    const { error: transactionError } = await supabase
      .from("transactions")
      .insert({
        user_id: userId,
        type: "wallet_funding",
        amount: paidAmount,
        status: "completed",
        description: "Wallet funded via Paystack",
        reference,
      });

    if (transactionError) {
      console.error(
        "Old transaction insert failed:",
        transactionError.message,
      );

      // Important: this is a failure after the wallet update. Check the
      // transaction and wallet before manually retrying or crediting again.
      return jsonResponse(
        { success: false, error: "Transaction recording failed" },
        500,
      );
    }

    return jsonResponse({
      success: true,
      message: "Old wallet credited successfully",
    });
  } catch (error) {
    console.error("paystack_webhook error:", error);

    return jsonResponse(
      { success: false, error: "Internal server error" },
      500,
    );
  }
});
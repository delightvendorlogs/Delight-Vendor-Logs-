import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://delightvendorlog.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ success: false, error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return reply({ success: false, error: "Please sign in first" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY");
    if (!supabaseUrl || !serviceRoleKey || !paystackSecret) {
      console.error("Logs Paystack verification configuration is incomplete");
      return reply({ success: false, error: "Payment verification is not configured" }, 500);
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const token = authHeader.slice("Bearer ".length).trim();
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user?.id) return reply({ success: false, error: "Invalid session" }, 401);

    let body: { reference?: unknown };
    try {
      body = await req.json();
    } catch {
      return reply({ success: false, error: "Invalid request body" }, 400);
    }

    const reference = typeof body.reference === "string" ? body.reference.trim() : "";
    if (!/^DVL-[0-9a-f-]{36}$/i.test(reference)) {
      return reply({ success: false, error: "Invalid Logs payment reference" }, 400);
    }

    const verifyResponse = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      { headers: { Authorization: `Bearer ${paystackSecret}` } },
    );

    const result = await verifyResponse.json();
    if (!verifyResponse.ok || !result?.status) {
      console.error("Paystack verification request failed:", result?.message || verifyResponse.status);
      return reply({ success: false, pending: true, message: "Payment confirmation is still pending" });
    }

    const payment = result.data;
    if (payment?.status !== "success") {
      return reply({ success: false, pending: true, message: "Paystack has not confirmed a successful payment yet" });
    }

    const metadata = payment?.metadata;
    const amountKobo = payment?.amount;
    if (
      payment?.reference !== reference ||
      payment?.currency !== "NGN" ||
      !Number.isSafeInteger(amountKobo) ||
      amountKobo < 10000 ||
      amountKobo % 100 !== 0 ||
      metadata?.user_id !== user.id ||
      metadata?.purpose !== "wallet_funding" ||
      metadata?.wallet_type !== "logs" ||
      metadata?.site !== "delightvendorlog"
    ) {
      console.error("Verified Paystack transaction did not match the Logs funding request");
      return reply({ success: false, error: "Payment details did not match this Logs wallet" }, 400);
    }

    const { data: creditResult, error: creditError } = await supabase.rpc(
      "process_logs_paystack_wallet_deposit",
      {
        p_user_id: user.id,
        p_amount: amountKobo / 100,
        p_reference: reference,
      },
    );

    if (creditError || !creditResult?.success) {
      console.error("Logs wallet credit failed:", creditError?.message || "Unexpected RPC response");
      return reply({ success: false, error: "Payment verified but wallet credit needs retry" }, 500);
    }

    return reply({
      success: true,
      already_processed: creditResult.already_processed === true,
      message: creditResult.already_processed ? "Payment was already credited" : "Logs wallet credited",
    });
  } catch (error) {
    console.error("verify_logs_paystack_payment error:", error);
    return reply({ success: false, error: "Payment verification failed" }, 500);
  }
});
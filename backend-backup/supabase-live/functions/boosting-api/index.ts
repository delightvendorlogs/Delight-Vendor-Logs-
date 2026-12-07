import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const SUPABASE_URL =
  Deno.env.get("SUPABASE_URL") ?? "";

const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const SIZZLE_SOCIAL_API_KEY = Deno.env.get("SIZZLE_SOCIAL_API_KEY") ?? "";
const SIZZLE_SOCIAL_BASE_URL = "https://app.sizzlesocial.ng/api/v1";
const FRESH_CONNECT_API_KEY = Deno.env.get("FRESH_CONNECT_API_KEY") ?? "";
const FRESH_CONNECT_BASE_URL = "https://www.freshconnect.com.ng/api/v1";

const DEFAULT_MARKUP_PERCENT = 50;

const supabaseAdmin = createClient(
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

function jsonResponse(
  data: unknown,
  status = 200
) {
  return new Response(
    JSON.stringify(data),
    {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    }
  );
}

function errorMessage(error: unknown): string {
  if (!error) return "Unknown error";

  if (typeof error === "string") {
    return error;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "object") {
    const obj = error as Record<string, unknown>;

    if (typeof obj.message === "string") {
      return obj.message;
    }

    if (typeof obj.error === "string") {
      return obj.error;
    }

    if (
      typeof obj.error === "object" &&
      obj.error !== null
    ) {
      const nested =
        obj.error as Record<string, unknown>;

      if (typeof nested.message === "string") {
        return nested.message;
      }
    }

    try {
      return JSON.stringify(error);
    } catch {
      return "Unknown error";
    }
  }

  return String(error);
}

function numberValue(
  value: unknown,
  fallback = 0
): number {
  const n = Number(value);

  return Number.isFinite(n)
    ? n
    : fallback;
}

function stringValue(
  value: unknown
): string {
  return typeof value === "string"
    ? value.trim()
    : "";
}

function roundMoney(
  value: number
): number {
  return Math.round(
    (value + Number.EPSILON) * 100
  ) / 100;
}

function calculateCustomerPrice(
  providerPrice: number,
  markupPercent: number
): number {
  return roundMoney(
    providerPrice *
      (1 + markupPercent / 100)
  );
}

function calculateOrderCharge(
  quantity: number,
  pricePerUnit: number,
  priceUnit: number,
  markupPercent: number
): number {
  if (
    quantity <= 0 ||
    pricePerUnit < 0 ||
    priceUnit <= 0
  ) {
    return 0;
  }

  const providerCharge =
    (quantity / priceUnit) *
    pricePerUnit;

  return calculateCustomerPrice(
    providerCharge,
    markupPercent
  );
}

function authTokenFromRequest(
  req: Request
): string {
  const header =
    req.headers.get("Authorization") ?? "";

  if (
    !header
      .toLowerCase()
      .startsWith("bearer ")
  ) {
    return "";
  }

  return header.slice(7).trim();
}

async function getAuthenticatedUser(
  req: Request
) {
  const token =
    authTokenFromRequest(req);

  if (!token) {
    throw new Error(
      "Authentication required"
    );
  }

  const {
    data: { user },
    error,
  } =
    await supabaseAdmin.auth.getUser(
      token
    );

  if (error || !user) {
    throw new Error(
      "Invalid or expired session"
    );
  }

  return {
    user,
    token,
  };
}

async function isAdmin(
  userId: string
): Promise<boolean> {
  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from("admin_users")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();

  if (error) {
    throw new Error(
      `Admin check failed: ${error.message}`
    );
  }

  return !!data;
}

async function requireAdmin(
  req: Request
) {
  const { user } =
    await getAuthenticatedUser(req);

  const admin =
    await isAdmin(user.id);

  if (!admin) {
    throw new Error(
      "Admin access required"
    );
  }

  return user;
}

async function providerRequest(provider: "Fresh Connect" | "Sizzle Social", action: string, params: Record<string, string | number> = {}) {
  const isFresh = provider === "Fresh Connect", key = isFresh ? FRESH_CONNECT_API_KEY : SIZZLE_SOCIAL_API_KEY;
  const baseUrl = isFresh ? FRESH_CONNECT_BASE_URL : SIZZLE_SOCIAL_BASE_URL;
  if (!key) throw new Error(`${provider} API key secret is not configured`);
  const form = new URLSearchParams({ key, action });
  for (const [name, value] of Object.entries(params)) form.set(name, String(value));
  const response = await fetch(baseUrl, { method: "POST", headers: { "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded" }, body: form.toString() });
  const raw = await response.text(); let data: any;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  const statusText = typeof data === "object" && data !== null ? stringValue(data.status).toLowerCase() : "";
  if (!response.ok || (data && typeof data === "object" && (data.error || data.success === false || statusText === "error" || statusText === "failed"))) {
    const message = typeof data === "object" && data !== null ? (data.error ?? data.message ?? data.detail ?? `HTTP ${response.status}`) : String(data);
    throw new Error(`${provider}: ${message}`);
  }
  return data;
}
async function freshConnectRequest(action: string, params: Record<string, string | number> = {}) { return await providerRequest("Fresh Connect", action, params); }
async function sizzleRequest(action: string, params: Record<string, string | number> = {}) { return await providerRequest("Sizzle Social", action, params); }

async function getMarkup(): Promise<number> {
  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from("boosting_settings")
      .select(
        "default_markup_percent"
      )
      .order("id", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle();

  if (error) {
    throw new Error(
      `Unable to load boosting settings: ${error.message}`
    );
  }

  if (!data) {
    return DEFAULT_MARKUP_PERCENT;
  }

  const markup =
    numberValue(
      data.default_markup_percent,
      DEFAULT_MARKUP_PERCENT
    );

  return markup >= 0
    ? markup
    : DEFAULT_MARKUP_PERCENT;
}

async function getBoostingProduct() {
  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from("products")
      .select(
        "id,name,category"
      )
      .eq(
        "name",
        "Social Media Boosting"
      )
      .eq(
        "category",
        "Boosting"
      )
      .limit(1)
      .maybeSingle();

  if (error) {
    throw new Error(
      `Unable to find boosting product: ${error.message}`
    );
  }

  if (!data) {
    throw new Error(
      "Social Media Boosting product was not found"
    );
  }

  return data;
}

async function syncFreshConnectServices() {
  const response = await freshConnectRequest("services");
  const list = Array.isArray(response) ? response : Array.isArray(response?.services) ? response.services : Array.isArray(response?.data) ? response.data : [];
  const rows = list.map((v: any) => {
    const id = stringValue(String(v.service ?? v.id ?? "")), name = stringValue(v.name), category = stringValue(v.category) || "Other", type = stringValue(v.type);
    const check = (category + " " + name + " " + type).toLowerCase();
    if (!id || !name || /account|digital.?goods|game.?account|buy.?account|account sale/.test(check) || v.destination_email !== undefined) return null;
    const rate = numberValue(v.rate, NaN);
    if (!Number.isFinite(rate) || rate < 0) return null;
    const min = Math.max(1, Math.floor(numberValue(v.min, 1))), max = Math.max(min, Math.floor(numberValue(v.max, 1000000)));
    return { provider: "Fresh Connect", provider_service_id: id, platform: category.split("|")[0].split("-")[0].trim() || "Other", service_name: name, service_type: type || null, provider_price: rate, price_unit: 1000, min_quantity: min, max_quantity: max, is_active: true, updated_at: new Date().toISOString() };
  }).filter(Boolean);
  if (!rows.length) throw new Error("Fresh Connect returned no eligible services; existing catalogue left unchanged.");
  const { error } = await supabaseAdmin.from("boosting_services").upsert(rows, { onConflict: "provider_service_id" });
  if (error) throw new Error("Fresh Connect sync failed: " + error.message);

  const freshIds = rows.map((row: any) => row.provider_service_id);
  const { data: oldFreshRows, error: oldFreshError } = await supabaseAdmin.from("boosting_services").select("provider_service_id").eq("provider", "Fresh Connect").eq("is_active", true);
  if (oldFreshError) throw new Error("Fresh Connect services were imported, but stale-service cleanup failed: " + oldFreshError.message);
  const freshIdSet = new Set(freshIds);
  const staleIds = (oldFreshRows ?? []).map((row: any) => row.provider_service_id).filter((id: string) => !freshIdSet.has(id));
  if (staleIds.length) {
    const { error: staleError } = await supabaseAdmin.from("boosting_services").update({ is_active: false, updated_at: new Date().toISOString() }).eq("provider", "Fresh Connect").in("provider_service_id", staleIds);
    if (staleError) throw new Error("Fresh Connect services imported, but stale-service cleanup failed: " + staleError.message);
  }
  const { error: legacyError } = await supabaseAdmin.from("boosting_services").update({ is_active: false, updated_at: new Date().toISOString() }).neq("provider", "Fresh Connect").eq("is_active", true);
  if (legacyError) throw new Error("Fresh Connect services imported, but old-provider services could not be disabled: " + legacyError.message);
  return { count: rows.length, services: rows };
}

async function getServices(
  req: Request
) {
  const url =
    new URL(req.url);

  const platform =
    stringValue(
      url.searchParams.get(
        "platform"
      )
    );

  const includeInactive =
    url.searchParams.get(
      "includeInactive"
    ) === "true";

  let query =
    supabaseAdmin
      .from("boosting_services")
      .select("*")
      .eq("provider", "Fresh Connect")
      .order("platform", {
        ascending: true,
      })
      .order("service_name", {
        ascending: true,
      });

  if (!includeInactive) {
    query =
      query.eq(
        "is_active",
        true
      );
  }

  if (platform) {
    query =
      query.ilike(
        "platform",
        platform
      );
  }

  let {
    data,
    error,
  } = await query;

  if (error) {
    throw new Error(
      `Unable to load boosting services: ${error.message}`
    );
  }

  /* Load only the active Fresh Connect catalogue. */
  if (
    !includeInactive &&
    (!data || data.length === 0)
  ) {
    await syncFreshConnectServices();

    let retryQuery =
      supabaseAdmin
        .from("boosting_services")
        .select("*")
        .eq("provider", "Fresh Connect")
        .eq("is_active", true)
        .order("platform", {
          ascending: true,
        })
        .order("service_name", {
          ascending: true,
        });

    if (platform) {
      retryQuery =
        retryQuery.ilike(
          "platform",
          platform
        );
    }

    const retryResult =
      await retryQuery;

    data =
      retryResult.data;

    error =
      retryResult.error;

    if (error) {
      throw new Error(
        `Unable to load boosting services after sync: ${error.message}`
      );
    }
  }

  const markup = await getMarkup();
  const { data: pricingSettings, error: pricingSettingsError } = await supabaseAdmin.from("boosting_settings").select("default_pricing_mode,default_fixed_price").order("id", { ascending: false }).limit(1).maybeSingle();
  if (pricingSettingsError) throw new Error(`Unable to load boosting pricing settings: ${pricingSettingsError.message}`);

  const services =
    (data ?? []).map(
      (service: any) => {
        const providerPrice =
          numberValue(
            service.provider_price
          );

        const priceUnit =
          numberValue(
            service.price_unit,
            1000
          );

        const override =
          service.price_override ===
            null ||
          service.price_override ===
            undefined
            ? null
            : numberValue(
                service.price_override
              );

        const serviceMarkup = service.markup_percent === null || service.markup_percent === undefined ? null : numberValue(service.markup_percent, NaN);
        const customerPricePerUnit = override !== null ? override
          : serviceMarkup !== null && Number.isFinite(serviceMarkup) ? calculateCustomerPrice(providerPrice, serviceMarkup)
          : pricingSettings?.default_pricing_mode === "fixed" && pricingSettings.default_fixed_price !== null ? numberValue(pricingSettings.default_fixed_price)
          : calculateCustomerPrice(providerPrice, markup);

        return {
          ...service,

          markup_percent: serviceMarkup !== null && Number.isFinite(serviceMarkup) ? serviceMarkup : markup,
          pricing_mode: override !== null ? "fixed" : serviceMarkup !== null && Number.isFinite(serviceMarkup) ? "markup" : pricingSettings?.default_pricing_mode ?? "markup",

          customer_price_per_unit:
            customerPricePerUnit,

          price_unit:
            priceUnit,
        };
      }
    );

  return jsonResponse({
    success: true,
    markup_percent: markup,
    pricing_mode: pricingSettings?.default_pricing_mode ?? "markup",
    default_fixed_price: pricingSettings?.default_fixed_price ?? null,
    services,
  });
}

async function syncServicesHandler(
  req: Request
) {
  await requireAdmin(req);

  const result =
    await syncFreshConnectServices();

  return jsonResponse({
    success: true,
    message:
      "Boosting services synced successfully",
    ...result,
  });
}

async function providerBalanceHandler(
  req: Request
) {
  await requireAdmin(req);

  const data =
    await freshConnectRequest(
      "balance"
    );

  return jsonResponse({
    success: true,
    balance:
      data?.balance ??
      data?.data?.balance ??
      0,
    data,
  });
}

async function updateMarkupHandler(
  req: Request
) {
  await requireAdmin(req);

  const body =
    await req.json();

  const markup =
    numberValue(
      body?.default_markup_percent,
      NaN
    );

  if (!Number.isFinite(markup)) {
    return jsonResponse(
      {
        success: false,
        error:
          "Invalid markup percentage",
      },
      400
    );
  }

  if (
    markup < 0 ||
    markup > 10000
  ) {
    return jsonResponse(
      {
        success: false,
        error:
          "Markup must be between 0 and 10000 percent",
      },
      400
    );
  }

  const {
    data: existing,
    error: existingError,
  } =
    await supabaseAdmin
      .from("boosting_settings")
      .select("id")
      .order("id", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle();

  if (existingError) {
    throw new Error(
      `Unable to load markup setting: ${existingError.message}`
    );
  }

  let result;

  if (existing?.id) {
    result =
      await supabaseAdmin
        .from("boosting_settings")
        .update({
          default_markup_percent:
            markup,
          updated_at:
            new Date().toISOString(),
        })
        .eq(
          "id",
          existing.id
        );
  } else {
    result =
      await supabaseAdmin
        .from("boosting_settings")
        .insert({
          default_markup_percent:
            markup,
        });
  }

  if (result.error) {
    throw new Error(
      `Unable to save markup: ${result.error.message}`
    );
  }

  return jsonResponse({
    success: true,
    message:
      "Default boosting markup updated",
    default_markup_percent:
      markup,
  });
}

async function updateServiceHandler(
  req: Request
) {
  await requireAdmin(req);

  const body =
    await req.json();

  const providerServiceId =
    stringValue(
      body?.provider_service_id
    );

  if (!providerServiceId) {
    return jsonResponse(
      {
        success: false,
        error:
          "provider_service_id is required",
      },
      400
    );
  }

  const updates: Record<
    string,
    any
  > = {
    updated_at:
      new Date().toISOString(),
  };

  if (
    body?.is_active !==
    undefined
  ) {
    updates.is_active =
      Boolean(
        body.is_active
      );
  }

  if (
    body?.price_unit !==
    undefined
  ) {
    const priceUnit =
      numberValue(
        body.price_unit,
        NaN
      );

    if (
      !Number.isFinite(
        priceUnit
      ) ||
      priceUnit <= 0
    ) {
      return jsonResponse(
        {
          success: false,
          error:
            "price_unit must be greater than zero",
        },
        400
      );
    }

    updates.price_unit =
      priceUnit;
  }

  if (
    body?.price_override !==
    undefined
  ) {
    if (
      body.price_override ===
        null ||
      body.price_override ===
        ""
    ) {
      updates.price_override =
        null;
    } else {
      const override =
        numberValue(
          body.price_override,
          NaN
        );

      if (
        !Number.isFinite(
          override
        ) ||
        override < 0
      ) {
        return jsonResponse(
          {
            success: false,
            error:
              "Invalid price_override",
          },
          400
        );
      }

      updates.price_override =
        override;
    }
  }

  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from(
        "boosting_services"
      )
      .update(updates)
      .eq(
        "provider_service_id",
        providerServiceId
      )
      .select("*")
      .maybeSingle();

  if (error) {
    throw new Error(
      `Unable to update boosting service: ${error.message}`
    );
  }

  if (!data) {
    return jsonResponse(
      {
        success: false,
        error:
          "Boosting service not found",
      },
      404
    );
  }

  return jsonResponse({
    success: true,
    service: data,
  });
}

async function getServiceById(
  providerServiceId: string
) {
  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from(
        "boosting_services"
      )
      .select("*")
      .eq("provider_service_id", providerServiceId)
      .eq("provider", "Fresh Connect")
      .maybeSingle();

  if (error) {
    throw new Error(
      `Unable to load boosting service: ${error.message}`
    );
  }

  if (!data) {
    throw new Error(
      "Boosting service not found"
    );
  }

  if (!data.is_active) {
    throw new Error(
      "This boosting service is currently unavailable"
    );
  }

  return data;
}

async function calculateServiceOrderPrice(
  service: any,
  quantity: number
) {
  const markup = await getMarkup();
  const { data: pricingSettings, error: pricingSettingsError } = await supabaseAdmin.from("boosting_settings").select("default_pricing_mode,default_fixed_price").order("id", { ascending: false }).limit(1).maybeSingle();
  if (pricingSettingsError) throw new Error(`Unable to load boosting pricing settings: ${pricingSettingsError.message}`);

  const providerPrice =
    numberValue(
      service.provider_price
    );

  const priceUnit =
    numberValue(
      service.price_unit,
      1000
    );

  const override =
    service.price_override ===
      null ||
    service.price_override ===
      undefined
      ? null
      : numberValue(
          service.price_override
        );

  let customerCharge: number;

  const serviceMarkup = service.markup_percent === null || service.markup_percent === undefined ? null : numberValue(service.markup_percent, NaN);
  let appliedMarkup = markup;
  if (override !== null) customerCharge = roundMoney((quantity / priceUnit) * override);
  else if (serviceMarkup !== null && Number.isFinite(serviceMarkup)) {
    appliedMarkup = serviceMarkup;
    customerCharge = calculateOrderCharge(quantity, providerPrice, priceUnit, serviceMarkup);
  } else if (pricingSettings?.default_pricing_mode === "fixed" && pricingSettings.default_fixed_price !== null) {
    customerCharge = roundMoney((quantity / priceUnit) * numberValue(pricingSettings.default_fixed_price));
  } else customerCharge = calculateOrderCharge(quantity, providerPrice, priceUnit, markup);

  const providerCharge =
    roundMoney(
      (quantity / priceUnit) *
        providerPrice
    );

  return {
    providerCharge,
    customerCharge,
    markup: appliedMarkup,
    priceUnit,
  };
}

async function getWalletBalance(
  userId: string
): Promise<number> {
  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from("wallet")
      .select("balance")
      .eq(
        "user-id",
        userId
      )
      .maybeSingle();

  if (error) {
    throw new Error(
      `Unable to load wallet: ${error.message}`
    );
  }

  return numberValue(
    data?.balance,
    0
  );
}

async function debitWallet(
  userId: string,
  amount: number
) {
  const {
    data,
    error,
  } =
    await supabaseAdmin.rpc(
      "debit_wallet",
      {
        p_user_id:
          userId,
        p_amount:
          amount,
      }
    );

  if (error) {
    throw new Error(
      error.message
    );
  }

  return numberValue(
    data,
    0
  );
}

async function refundWallet(
  userId: string,
  amount: number
) {
  const {
    data,
    error,
  } =
    await supabaseAdmin.rpc(
      "refund_wallet",
      {
        p_user_id:
          userId,
        p_amount:
          amount,
      }
    );

  if (error) {
    throw new Error(
      `Refund failed: ${error.message}`
    );
  }

  return numberValue(
    data,
    0
  );
}

async function createPurchase(
  userId: string,
  productId: number,
  amount: number,
  content: string
) {
  /*
   * purchases.id has a PostgreSQL
   * sequence but the column currently
   * has no DEFAULT.
   *
   * Obtain the latest ID and retry with
   * a new ID if another purchase was
   * created concurrently.
   */

  for (
    let attempt = 0;
    attempt < 5;
    attempt++
  ) {
    const {
      data: latest,
      error: latestError,
    } =
      await supabaseAdmin
        .from("purchases")
        .select("id")
        .order("id", {
          ascending: false,
        })
        .limit(1)
        .maybeSingle();

    if (latestError) {
      throw new Error(
        `Unable to determine purchase ID: ${latestError.message}`
      );
    }

    const latestId =
      numberValue(
        latest?.id,
        0
      );

    const purchaseId =
      Math.floor(
        latestId
      ) + 1;

    const {
      data,
      error,
    } =
      await supabaseAdmin
        .from("purchases")
        .insert({
          id: purchaseId,
          user_id:
            userId,
          product_id:
            productId,
          product_name:
            "Social Media Boosting",
          amount:
            amount,
          content:
            content,
          status:
            "completed",
        })
        .select("*")
        .maybeSingle();

    if (!error) {
      return data;
    }

    /*
     * If another request took this ID,
     * try again using the newest ID.
     */
    if (
      error.code ===
      "23505"
    ) {
      continue;
    }

    throw new Error(
      `Unable to create purchase: ${error.message}`
    );
  }

  throw new Error(
    "Unable to create purchase after multiple attempts"
  );
}

async function createTransaction(
  userId: string,
  amount: number,
  providerOrderId: string,
  serviceName: string,
  link: string,
  quantity: number
) {
  const negativeAmount =
    -Math.abs(
      roundMoney(
        amount
      )
    );

  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from("transactions")
      .insert({
        user_id:
          userId,

        type:
          "boosting_purchase",

        amount:
          negativeAmount,

        status:
          "completed",

        description:
          `Social Media Boosting - ${serviceName} - ${quantity} units - ${link}`,

        reference:
          providerOrderId,
      })
      .select("*")
      .maybeSingle();

  if (error) {
    throw new Error(
      `Unable to create transaction: ${error.message}`
    );
  }

  return data;
}

async function placeOrderHandler(
  req: Request
) {
  const { user } =
    await getAuthenticatedUser(
      req
    );

  const body =
    await req.json();

  const providerServiceId =
    stringValue(
      body?.serviceId ??
      body?.provider_service_id
    );

  const link =
    stringValue(
      body?.link
    );

  const quantity =
    Number(
      body?.quantity
    );

  if (!providerServiceId) {
    return jsonResponse(
      {
        success: false,
        error:
          "Service is required",
      },
      400
    );
  }

  if (!link) {
    return jsonResponse(
      {
        success: false,
        error:
          "Link is required",
      },
      400
    );
  }

  if (
    !Number.isFinite(
      quantity
    ) ||
    !Number.isInteger(
      quantity
    ) ||
    quantity <= 0
  ) {
    return jsonResponse(
      {
        success: false,
        error:
          "Quantity must be a whole number greater than zero",
      },
      400
    );
  }

  const service =
    await getServiceById(
      providerServiceId
    );

  const minQuantity =
    Math.floor(
      numberValue(
        service.min_quantity,
        1
      )
    );

  const maxQuantity =
    Math.floor(
      numberValue(
        service.max_quantity,
        1000000
      )
    );

  if (
    quantity <
    minQuantity
  ) {
    return jsonResponse(
      {
        success: false,
        error:
          `Minimum quantity for this service is ${minQuantity}`,
      },
      400
    );
  }

  if (
    quantity >
    maxQuantity
  ) {
    return jsonResponse(
      {
        success: false,
        error:
          `Maximum quantity for this service is ${maxQuantity}`,
      },
      400
    );
  }

  const {
    providerCharge,
    customerCharge,
    markup,
    priceUnit,
  } =
    await calculateServiceOrderPrice(
      service,
      quantity
    );

  if (
    !Number.isFinite(
      customerCharge
    ) ||
    customerCharge <= 0
  ) {
    return jsonResponse(
      {
        success: false,
        error:
          "Unable to calculate service price",
      },
      400
    );
  }

  /*
   * Check wallet before attempting
   * anything.
   */
  const balanceBefore =
    await getWalletBalance(
      user.id
    );

  if (
    balanceBefore <
    customerCharge
  ) {
    const shortfall =
      roundMoney(
        customerCharge -
          balanceBefore
      );

    return jsonResponse(
      {
        success: false,
        code:
          "INSUFFICIENT_BALANCE",

        error:
          "Insufficient wallet balance. Please fund your wallet.",

        required:
          customerCharge,

        balance:
          balanceBefore,

        shortfall:
          shortfall,
      },
      402
    );
  }

  /*
   * Debit first so two simultaneous
   * orders cannot spend the same wallet
   * balance.
   */
  let newBalance: number;

  try {
    newBalance =
      await debitWallet(
        user.id,
        customerCharge
      );
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        code:
          "INSUFFICIENT_BALANCE",
        error:
          errorMessage(
            error
          ),
      },
      402
    );
  }

  let providerOrder: any;

  try {
    providerOrder =
      await freshConnectRequest("add", {
        service: providerServiceId,
        link,
        quantity,
      });
  } catch (error) {
    /*
     * Provider failed, so return the
     * customer's money immediately.
     * Keep provider-specific details private.
     */
    const providerErrorText = errorMessage(error);
    const providerInsufficientFunds =
      /insufficient|not enough funds|low balance|balance too low|insufficient balance/i.test(providerErrorText);
    const customerSafeProviderMessage = providerInsufficientFunds
      ? "Insufficient funds. Please contact support."
      : providerErrorText;

    try {
      await refundWallet(
        user.id,
        customerCharge
      );
    } catch (refundError) {
      console.error(
        "CRITICAL REFUND ERROR:",
        errorMessage(
          refundError
        )
      );

      return jsonResponse(
        {
          success: false,
          error: providerInsufficientFunds
            ? "Insufficient funds. Please contact support."
            : "The provider order failed and the automatic refund also failed. Please contact support immediately.",
          code: providerInsufficientFunds
            ? "PROVIDER_INSUFFICIENT_FUNDS"
            : "PROVIDER_ORDER_FAILED",
          refund_required:
            true,
          amount:
            customerCharge,
        },
        500
      );
    }

    return jsonResponse(
      {
        success: false,
        error:
          customerSafeProviderMessage,
        code: providerInsufficientFunds
          ? "PROVIDER_INSUFFICIENT_FUNDS"
          : "PROVIDER_ORDER_FAILED",
        refunded:
          true,
        refunded_amount:
          customerCharge,
      },
      502
    );
  }

  const providerData =
    providerOrder?.data ??
    (providerOrder?.order !== null && typeof providerOrder?.order === "object"
      ? providerOrder.order
      : providerOrder);

  const providerOrderId =
    String(
      providerData?.order ??
      providerData?.id ??
      providerData?.orderId ??
      providerData?.order_id ??
      ""
    ).trim();

  if (!providerOrderId) {
    /*
     * Provider responded successfully
     * but did not return an order ID.
     * Refund.
     */
    try {
      await refundWallet(
        user.id,
        customerCharge
      );
    } catch (refundError) {
      console.error(
        "CRITICAL REFUND ERROR:",
        errorMessage(
          refundError
        )
      );
    }

    return jsonResponse(
      {
        success: false,
        error:
          "Provider did not return a valid order ID. Your wallet was refunded.",
        refunded:
          true,
      },
      502
    );
  }

  const providerStatus =
    stringValue(
      providerData?.status
    ) || "pending";

  const startCount =
    providerData?.startCount ??
    providerData?.start_count ??
    null;

  const remains =
    providerData?.remains ??
    null;

  const content =
    JSON.stringify({
      type:
        "boosting",

      provider:
        "Fresh Connect",

      provider_order_id:
        providerOrderId,

      provider_service_id:
        providerServiceId,

      platform:
        service.platform,

      service_name:
        service.service_name,

      service_type:
        service.service_type,

      link:
        link,

      quantity:
        quantity,

      provider_charge:
        providerCharge,

      customer_charge:
        customerCharge,

      markup_percent:
        markup,

      status:
        providerStatus,

      start_count:
        startCount,

      remains:
        remains,
    });

  /*
   * Create the existing purchase
   * record.
   */
  let purchase: any;

  try {
    const product =
      await getBoostingProduct();

    purchase =
      await createPurchase(
        user.id,
        Number(
          product.id
        ),
        customerCharge,
        content
      );
  } catch (error) {
    /*
     * Provider order exists, but our
     * local purchase record failed.
     * Refund customer.
     */
    try {
      await refundWallet(
        user.id,
        customerCharge
      );
    } catch (refundError) {
      console.error(
        "CRITICAL REFUND ERROR:",
        errorMessage(
          refundError
        )
      );
    }

    return jsonResponse(
      {
        success: false,
        error:
          `Order was created at the provider but local purchase recording failed: ${errorMessage(error)}`,
        provider_order_id:
          providerOrderId,
        refunded:
          true,
      },
      500
    );
  }

  /*
   * Save the detailed boosting order.
   */
  const {
    data: boostingOrder,
    error:
      boostingOrderError,
  } =
    await supabaseAdmin
      .from(
        "boosting_orders"
      )
      .insert({
        user_id:
          user.id,

        provider_order_id:
          providerOrderId,

        provider:
          "Fresh Connect",

        provider_service_id:
          providerServiceId,

        platform:
          service.platform,

        service_name:
          service.service_name,

        service_type:
          service.service_type,

        link:
          link,

        quantity:
          quantity,

        provider_price:
          numberValue(
            service.provider_price
          ),

        customer_price:
          service.price_override !==
            null &&
          service.price_override !==
            undefined
            ? numberValue(
                service.price_override
              )
            : calculateCustomerPrice(
                numberValue(
                  service.provider_price
                ),
                markup
              ),

        markup_percent:
          markup,

        provider_charge:
          providerCharge,

        customer_charge:
          customerCharge,

        start_count:
          startCount,

        remains:
          remains,

        status:
          providerStatus,

        purchase_id:
          purchase.id,

        updated_at:
          new Date().toISOString(),
      })
      .select("*")
      .maybeSingle();

  if (boostingOrderError) {
    /*
     * The provider order and purchase
     * have already been created.
     * Refund the wallet rather than
     * leaving the customer charged.
     */
    try {
      await refundWallet(
        user.id,
        customerCharge
      );
    } catch (refundError) {
      console.error(
        "CRITICAL REFUND ERROR:",
        errorMessage(
          refundError
        )
      );
    }

    return jsonResponse(
      {
        success: false,
        error:
          `Boosting order could not be saved: ${boostingOrderError.message}`,
        provider_order_id:
          providerOrderId,
        purchase_id:
          purchase.id,
        refunded:
          true,
      },
      500
    );
  }

  /*
   * Finally create the negative
   * transaction.
   */
  let transaction: any;

  try {
    transaction =
      await createTransaction(
        user.id,
        customerCharge,
        providerOrderId,
        service.service_name,
        link,
        quantity
      );
  } catch (error) {
    /*
     * Transaction failed after the
     * order was created. Refund the
     * wallet so the customer does not
     * lose money without a transaction.
     */
    try {
      await refundWallet(
        user.id,
        customerCharge
      );
    } catch (refundError) {
      console.error(
        "CRITICAL REFUND ERROR:",
        errorMessage(
          refundError
        )
      );
    }

    return jsonResponse(
      {
        success: false,
        error:
          `Boosting order was created but transaction recording failed: ${errorMessage(error)}`,
        provider_order_id:
          providerOrderId,
        purchase_id:
          purchase.id,
        boosting_order_id:
          boostingOrder.id,
        refunded:
          true,
      },
      500
    );
  }

  return jsonResponse({
    success: true,

    message:
      "Boosting order placed successfully",

    order: {
      id:
        boostingOrder.id,

      provider_order_id:
        providerOrderId,

      purchase_id:
        purchase.id,

      provider_service_id:
        providerServiceId,

      platform:
        service.platform,

      service_name:
        service.service_name,

      link:
        link,

      quantity:
        quantity,

      provider_charge:
        providerCharge,

      customer_charge:
        customerCharge,

      markup_percent:
        markup,

      status:
        providerStatus,

      start_count:
        startCount,

      remains:
        remains,
    },

    transaction:
      transaction,

    balance:
      newBalance,
  });
}

async function getOrderStatusHandler(
  req: Request
) {
  const { user } =
    await getAuthenticatedUser(
      req
    );

  const url =
    new URL(req.url);

  const id =
    stringValue(
      url.searchParams.get(
        "id"
      )
    );

  if (!id) {
    return jsonResponse(
      {
        success: false,
        error:
          "Order ID is required",
      },
      400
    );
  }

  const {
    data: localOrder,
    error: localError,
  } =
    await supabaseAdmin
      .from(
        "boosting_orders"
      )
      .select("*")
      .eq(
        "id",
        id
      )
      .eq(
        "user_id",
        user.id
      )
      .maybeSingle();

  if (localError) {
    throw new Error(
      `Unable to load order: ${localError.message}`
    );
  }

  if (!localOrder) {
    return jsonResponse(
      {
        success: false,
        error:
          "Order not found",
      },
      404
    );
  }

  if (
    !localOrder.provider_order_id
  ) {
    return jsonResponse({
      success: true,
      order:
        localOrder,
    });
  }

  const provider = localOrder.provider === "Sizzle Social"
    ? await sizzleRequest("status", { order: localOrder.provider_order_id })
    : await freshConnectRequest("status", { Order: localOrder.provider_order_id });

  const providerData =
    provider?.order ??
    provider?.data ??
    provider;

  const newStatus =
    stringValue(
      providerData?.status
    ) ||
    localOrder.status;

  const newStartCount =
    providerData?.startCount ??
    providerData?.start_count ??
    localOrder.start_count ??
    null;

  const newRemains =
    providerData?.remains ??
    localOrder.remains ??
    null;

  const {
    data: updated,
    error:
      updateError,
  } =
    await supabaseAdmin
      .from(
        "boosting_orders"
      )
      .update({
        status:
          newStatus,

        start_count:
          newStartCount,

        remains:
          newRemains,

        updated_at:
          new Date().toISOString(),
      })
      .eq(
        "id",
        localOrder.id
      )
      .eq(
        "user_id",
        user.id
      )
      .select("*")
      .maybeSingle();

  if (updateError) {
    throw new Error(
      `Unable to update order status: ${updateError.message}`
    );
  }

  return jsonResponse({
    success: true,

    order:
      updated ??
      localOrder,

    provider:
      providerData,
  });
}

async function myOrdersHandler(
  req: Request
) {
  const { user } =
    await getAuthenticatedUser(
      req
    );

  const url =
    new URL(req.url);

  const limitRaw =
    Number(
      url.searchParams.get(
        "limit"
      ) ?? "50"
    );

  const limit =
    Math.min(
      100,
      Math.max(
        1,
        Number.isFinite(
          limitRaw
        )
          ? Math.floor(
              limitRaw
            )
          : 50
      )
    );

  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from(
        "boosting_orders"
      )
      .select("*")
      .eq(
        "user_id",
        user.id
      )
      .order(
        "created_at",
        {
          ascending:
            false,
        }
      )
      .limit(
        limit
      );

  if (error) {
    throw new Error(
      `Unable to load boosting orders: ${error.message}`
    );
  }

  return jsonResponse({
    success: true,
    orders:
      data ?? [],
  });
}

async function adminOrdersHandler(
  req: Request
) {
  await requireAdmin(
    req
  );

  const url =
    new URL(req.url);

  const limitRaw =
    Number(
      url.searchParams.get(
        "limit"
      ) ?? "100"
    );

  const limit =
    Math.min(
      100,
      Math.max(
        1,
        Number.isFinite(
          limitRaw
        )
          ? Math.floor(
              limitRaw
            )
          : 100
      )
    );

  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from(
        "boosting_orders"
      )
      .select("*")
      .order(
        "created_at",
        {
          ascending:
            false,
        }
      )
      .limit(
        limit
      );

  if (error) {
    throw new Error(
      `Unable to load boosting orders: ${error.message}`
    );
  }

  return jsonResponse({
    success: true,
    orders:
      data ?? [],
  });
}

async function getWalletHandler(
  req: Request
) {
  const { user } =
    await getAuthenticatedUser(
      req
    );

  const balance =
    await getWalletBalance(
      user.id
    );

  return jsonResponse({
    success: true,
    balance,
  });
}

async function previewPriceHandler(
  req: Request
) {
  const { user } =
    await getAuthenticatedUser(
      req
    );

  void user;

  const body =
    await req.json();

  const providerServiceId =
    stringValue(
      body?.serviceId ??
      body?.provider_service_id
    );

  const quantity =
    Number(
      body?.quantity
    );

  if (!providerServiceId) {
    return jsonResponse(
      {
        success: false,
        error:
          "Service is required",
      },
      400
    );
  }

  if (
    !Number.isFinite(
      quantity
    ) ||
    !Number.isInteger(
      quantity
    ) ||
    quantity <= 0
  ) {
    return jsonResponse(
      {
        success: false,
        error:
          "Quantity must be a whole number greater than zero",
      },
      400
    );
  }

  const service =
    await getServiceById(
      providerServiceId
    );

  const minQuantity =
    Math.floor(
      numberValue(
        service.min_quantity,
        1
      )
    );

  const maxQuantity =
    Math.floor(
      numberValue(
        service.max_quantity,
        1000000
      )
    );

  if (
    quantity <
      minQuantity ||
    quantity >
      maxQuantity
  ) {
    return jsonResponse(
      {
        success: false,
        error:
          `Quantity must be between ${minQuantity} and ${maxQuantity}`,
      },
      400
    );
  }

  const {
    providerCharge,
    customerCharge,
    markup,
    priceUnit,
  } =
    await calculateServiceOrderPrice(
      service,
      quantity
    );

  return jsonResponse({
    success: true,

    service: {
      provider_service_id:
        service.provider_service_id,

      platform:
        service.platform,

      service_name:
        service.service_name,

      service_type:
        service.service_type,

      min_quantity:
        minQuantity,

      max_quantity:
        maxQuantity,
    },

    quantity:
      quantity,

    provider_charge:
      providerCharge,

    customer_charge:
      customerCharge,

    markup_percent:
      markup,

    price_unit:
      priceUnit,
  });
}

async function handleRequest(
  req: Request
) {
  if (
    req.method ===
    "OPTIONS"
  ) {
    return new Response(
      "ok",
      {
        headers:
          corsHeaders,
      }
    );
  }

  const url =
    new URL(req.url);

  const path =
    url.pathname
      .replace(
        /^\/functions\/v1\/boosting-api/,
        ""
      )
      .replace(
        /^\/boosting-api/,
        ""
      ) || "/";

  const method =
    req.method.toUpperCase();

  /*
   * GET /services
   */
  if (
    method === "GET" &&
    path === "/services"
  ) {
    return await getServices(
      req
    );
  }

  /*
   * POST /sync-services
   */
  if (
    method === "POST" &&
    path === "/sync-services"
  ) {
    return await syncServicesHandler(
      req
    );
  }

  /*
   * GET /wallet
   *
   * Customer wallet balance.
   */
  if (
    method === "GET" &&
    path === "/wallet"
  ) {
    return await getWalletHandler(
      req
    );
  }

  /*
   * GET /provider-balance
   */
  if (
    method === "GET" &&
    path ===
      "/provider-balance"
  ) {
    return await providerBalanceHandler(
      req
    );
  }

  /*
   * POST /markup
   */
  if (
    method === "POST" &&
    path === "/markup"
  ) {
    return await updateMarkupHandler(
      req
    );
  }

  /*
   * POST /service
   */
  if (
    method === "POST" &&
    path === "/service"
  ) {
    return await updateServiceHandler(
      req
    );
  }

  /*
   * POST /preview
   */
  if (
    method === "POST" &&
    path === "/preview"
  ) {
    return await previewPriceHandler(
      req
    );
  }

  /*
   * POST /order
   */
  if (
    method === "POST" &&
    path === "/order"
  ) {
    return await placeOrderHandler(
      req
    );
  }

  /*
   * GET /order?id=123
   */
  if (
    method === "GET" &&
    path === "/order"
  ) {
    return await getOrderStatusHandler(
      req
    );
  }

  /*
   * GET /my-orders
   */
  if (
    method === "GET" &&
    path === "/my-orders"
  ) {
    return await myOrdersHandler(
      req
    );
  }

  /*
   * GET /admin-orders
   */
  if (
    method === "GET" &&
    path === "/admin-orders"
  ) {
    return await adminOrdersHandler(
      req
    );
  }

  /*
   * GET /sync
   *
   * Convenience endpoint for admin.
   */
  if (
    method === "GET" &&
    path === "/sync"
  ) {
    await requireAdmin(
      req
    );

    const result =
      await syncFreshConnectServices();

    return jsonResponse({
      success: true,
      message:
        "Boosting services synced successfully",
      ...result,
    });
  }

  /*
   * Root metadata.
   */
  if (
    method === "GET" &&
    path === "/"
  ) {
    return jsonResponse({
      success: true,

      name:
        "Delight Vendor Logs Boosting API",

      provider:
        "Fresh Connect",

      markup:
        await getMarkup(),

      endpoints: [
        "GET /services",
        "GET /wallet",
        "GET /provider-balance",
        "POST /sync-services",
        "POST /markup",
        "POST /service",
        "POST /preview",
        "POST /order",
        "GET /order?id=...",
        "GET /my-orders",
        "GET /admin-orders",
      ],
    });
  }

  return jsonResponse(
    {
      success: false,
      error:
        "Endpoint not found",
    },
    404
  );
}

Deno.serve(
  async (req: Request) => {
    try {
      return await handleRequest(
        req
      );
    } catch (error) {
      console.error(
        "Boosting API error:",
        error
      );

      const message =
        errorMessage(
          error
        );

      const lowerMessage =
        message.toLowerCase();

      const status =
        lowerMessage.includes(
          "authentication"
        ) ||
        lowerMessage.includes(
          "invalid or expired session"
        )
          ? 401
          : lowerMessage.includes(
              "admin access required"
            )
          ? 403
          : 500;

      return jsonResponse(
        {
          success: false,
          error:
            message,
        },
        status
      );
    }
  }
);
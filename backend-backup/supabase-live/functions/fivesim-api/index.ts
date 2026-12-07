import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL =
  Deno.env.get("SUPABASE_URL") ?? "";

const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const SUPABASE_ANON_KEY =
  Deno.env.get("SUPABASE_ANON_KEY") ??
  Deno.env.get("SB_PUBLISHABLE_KEY") ??
  "";

const FIVESIM_API_KEY =
  Deno.env.get("FIVESIM_API_KEY")?.trim() ?? "";

const FIVESIM_BASE =
  "https://5sim.net";

const DEFAULT_MARKUP_PERCENT = 100;

const supabaseAdmin =
  createClient(
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

/* ============================================================
   RESPONSE
============================================================ */

function json(
  body: unknown,
  status = 200
) {
  return new Response(
    JSON.stringify(body),
    {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type":
          "application/json",
      },
    }
  );
}

/* ============================================================
   ERROR
============================================================ */

class FiveSimError extends Error {
  status: number;
  providerStatus: number | null;

  constructor(
    message: string,
    status = 400,
    providerStatus: number | null = null
  ) {
    super(message);
    this.name = "FiveSimError";
    this.status = status;
    this.providerStatus =
      providerStatus;
  }
}

/* ============================================================
   SAFE STRING
============================================================ */

function safeString(
  value: any,
  fallback = ""
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return fallback;
  }

  if (typeof value === "string") {
    return value.trim();
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value).trim();
  }

  if (
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    const candidates = [
      value.name,
      value.text,
      value.title,
      value.label,
      value.eng,
      value.country,
      value.iso,
      value.iso2,
      value.code,
      value.key,
      value.slug,
      value.operator,
      value.product,
      value.service,
    ];

    for (
      const candidate of candidates
    ) {
      const result =
        safeString(candidate);

      if (result) {
        return result;
      }
    }
  }

  return fallback;
}

/* ============================================================
   NUMBER
============================================================ */

function numberValue(
  value: any,
  fallback = 0
): number {
  const n = Number(value);

  return Number.isFinite(n)
    ? n
    : fallback;
}

/* ============================================================
   OBJECT
============================================================ */

function isObject(
  value: any
): boolean {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

/* ============================================================
   PRICE ROW DETECTION
============================================================ */

function hasPriceFields(
  value: any
): boolean {
  if (!isObject(value)) {
    return false;
  }

  return (
    value.cost !== undefined ||
    value.price !== undefined ||
    value.rate !== undefined ||
    value.Price !== undefined ||
    value.USD !== undefined
  );
}

/* ============================================================
   STOCK ROW DETECTION
============================================================ */

function hasStockFields(
  value: any
): boolean {
  if (!isObject(value)) {
    return false;
  }

  return (
    value.Qty !== undefined ||
    value.qty !== undefined ||
    value.count !== undefined ||
    value.stock !== undefined ||
    value.quantity !== undefined ||
    value.available !== undefined
  );
}

/* ============================================================
   OPERATOR MAP DETECTION
============================================================ */

function looksLikeOperatorMap(
  value: any
): boolean {
  if (!isObject(value)) {
    return false;
  }

  const entries =
    Object.entries(value);

  if (!entries.length) {
    return false;
  }

  let matches = 0;

  for (
    const [, child] of entries
  ) {
    if (
      isObject(child) &&
      (
        hasPriceFields(child) ||
        hasStockFields(child)
      )
    ) {
      matches++;
    }
  }

  return matches > 0;
}

/* ============================================================
   5SIM CREDENTIAL
============================================================ */

function validateFiveSimKey() {
  let key =
    String(
      FIVESIM_API_KEY ?? ""
    ).trim();

  if (
    (
      key.startsWith('"') &&
      key.endsWith('"')
    ) ||
    (
      key.startsWith("'") &&
      key.endsWith("'")
    )
  ) {
    key =
      key
        .slice(1, -1)
        .trim();
  }

  if (!key) {
    throw new FiveSimError(
      "5SIM API credential is not configured.",
      500
    );
  }

  for (
    const character of key
  ) {
    if (
      character.charCodeAt(0) >
      255
    ) {
      throw new FiveSimError(
        "The 5SIM credential contains an invalid character.",
        500
      );
    }
  }

  return key;
}

/* ============================================================
   5SIM REQUEST
============================================================ */

async function fiveSimRequest(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    authenticated?: boolean;
  } = {}
) {
  const method =
    options.method ?? "GET";

  const authenticated =
    options.authenticated !== false;

  const url =
    path.startsWith("http")
      ? path
      : `${FIVESIM_BASE}${path}`;

  const headers =
    new Headers();

  headers.set(
    "Accept",
    "application/json"
  );

  if (
    options.body !== undefined
  ) {
    headers.set(
      "Content-Type",
      "application/json"
    );
  }

  if (authenticated) {
    headers.set(
      "Authorization",
      `Bearer ${validateFiveSimKey()}`
    );
  }

  let response: Response;

  try {
    response =
      await fetch(
        url,
        {
          method,
          headers,
          body:
            options.body !== undefined
              ? JSON.stringify(
                  options.body
                )
              : undefined,
        }
      );
  } catch (error) {
    throw new FiveSimError(
      `Unable to connect to 5SIM: ${
        error instanceof Error
          ? error.message
          : String(error)
      }`,
      502
    );
  }

  const raw =
    await response.text();

  let data: any = null;

  try {
    data =
      raw
        ? JSON.parse(raw)
        : null;
  } catch {
    data = raw;
  }

  if (!response.ok) {
    const providerMessage =
      isObject(data)
        ? safeString(
            data.message ||
              data.error ||
              data.description ||
              ""
          )
        : safeString(data);

    if (
      response.status === 401 ||
      response.status === 403
    ) {
      console.error(
        "5SIM authorization rejected:",
        {
          status:
            response.status,
          providerMessage,
        }
      );

      throw new FiveSimError(
        "5SIM authorization failed. The 5SIM credential was rejected by 5SIM.",
        401,
        response.status
      );
    }

    const lower =
      providerMessage.toLowerCase();

    if (
      lower.includes("balance") ||
      lower.includes("fund") ||
      lower.includes("money") ||
      lower.includes("insufficient") ||
      lower.includes("not enough") ||
      lower.includes("credit")
    ) {
      throw new FiveSimError(
        "Number available. Please fund wallet. Contact support.",
        402,
        response.status
      );
    }

    throw new FiveSimError(
      providerMessage ||
        `5SIM request failed (${response.status}).`,
      response.status,
      response.status
    );
  }

  return data;
}

/* ============================================================
   SUPABASE USER
============================================================ */

async function getUser(
  req: Request
) {
  const authorization =
    req.headers.get(
      "Authorization"
    );

  if (!authorization) {
    throw new FiveSimError(
      "Authentication required.",
      401
    );
  }

  const token =
    authorization
      .replace(
        /^Bearer\s+/i,
        ""
      )
      .trim();

  if (!token) {
    throw new FiveSimError(
      "Authentication required.",
      401
    );
  }

  const client =
    createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY,
      {
        global: {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        },
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

  const {
    data,
    error
  } =
    await client.auth.getUser(
      token
    );

  if (
    error ||
    !data?.user
  ) {
    throw new FiveSimError(
      "Your session has expired. Please log in again.",
      401
    );
  }

  return {
    user: data.user,
    token,
    client,
  };
}

/* ============================================================
   COUNTRY NAME
============================================================ */

function countryName(
  key: any,
  value: any
): string {
  const direct =
    safeString(value?.text) ||
    safeString(value?.name) ||
    safeString(value?.eng) ||
    safeString(value?.country) ||
    safeString(value?.title);

  if (direct) {
    return direct;
  }

  const keyText =
    safeString(key);

  const known: Record<
    string,
    string
  > = {
    us: "United States",
    usa: "United States",
    uk: "United Kingdom",
    gb: "United Kingdom",
    england: "England",
    ng: "Nigeria",
    in: "India",
    ca: "Canada",
    au: "Australia",
    de: "Germany",
    fr: "France",
    es: "Spain",
    it: "Italy",
    nl: "Netherlands",
    br: "Brazil",
    mx: "Mexico",
    id: "Indonesia",
    ph: "Philippines",
    za: "South Africa",
    vn: "Vietnam",
    pl: "Poland",
  };

  if (
    known[
      keyText.toLowerCase()
    ]
  ) {
    return known[
      keyText.toLowerCase()
    ];
  }

  return (
    keyText ||
    "Unknown"
  );
}

/* ============================================================
   COUNTRY KEY
============================================================ */

function countryKey(
  key: any,
  value: any
): string {
  const possible = [
    value?.iso,
    value?.iso2,
    value?.code,
    value?.key,
    key,
  ];

  for (
    const item of possible
  ) {
    const result =
      safeString(item);

    if (result) {
      return result.toLowerCase();
    }
  }

  return "";
}

/* ============================================================
   NORMALIZE COUNTRY
============================================================ */

function normalizeCountry(
  key: any,
  value: any
) {
  const code =
    countryKey(
      key,
      value
    );

  const name =
    countryName(
      key,
      value
    );

  return {
    id: code,
    key: code,
    country_key: code,
    code,
    iso: code,
    name,
    country_name: name,
    eng: name,
  };
}

/* ============================================================
   COUNTRIES
============================================================ */

async function getCountries() {
  const data =
    await fiveSimRequest(
      "/v1/guest/countries",
      {
        authenticated: false,
      }
    );

  const result: any[] = [];

  if (
    Array.isArray(data)
  ) {
    for (
      const item of data
    ) {
      if (!isObject(item)) {
        continue;
      }

      const code =
        countryKey(
          item?.iso ||
            item?.iso2 ||
            item?.code ||
            item?.key ||
            item?.country ||
            "",
          item
        );

      if (!code) {
        continue;
      }

      result.push(
        normalizeCountry(
          code,
          item
        )
      );
    }
  } else if (
    isObject(data)
  ) {
    for (
      const [
        key,
        value
      ] of Object.entries(data)
    ) {
      const code =
        countryKey(
          key,
          value
        );

      if (!code) {
        continue;
      }

      result.push(
        normalizeCountry(
          code,
          value
        )
      );
    }
  }

  const unique =
    new Map<
      string,
      any
    >();

  for (
    const country of result
  ) {
    const key =
      String(
        country.country_key
      )
        .trim()
        .toLowerCase();

    if (!key) {
      continue;
    }

    if (
      !unique.has(key)
    ) {
      unique.set(
        key,
        country
      );
    }
  }

  return Array.from(
    unique.values()
  ).sort(
    (a, b) =>
      String(
        a.name
      ).localeCompare(
        String(
          b.name
        )
      )
  );
}

/* ============================================================
   PRODUCT / SERVICE NORMALIZATION
============================================================ */

function normalizeService(
  key: string,
  value: any
) {
  const code =
    safeString(
      key
    ).toLowerCase();

  const display =
    safeString(
      value?.name ||
        value?.label ||
        value?.title
    ) || code;

  let stock = 0;

  if (
    isObject(value)
  ) {
    const operatorValues =
      Object.values(value);

    for (
      const operatorValue of operatorValues
    ) {
      if (
        isObject(operatorValue)
      ) {
        stock +=
          stockValue(
            operatorValue
          );
      }
    }

    if (
      stock <= 0 &&
      (
        hasPriceFields(value) ||
        hasStockFields(value)
      )
    ) {
      stock =
        stockValue(value);
    }
  }

  return {
    id: code,
    code,
    key: code,
    product: code,
    service_code: code,
    service_name: display,
    name: display,
    label: display,
    stock,
  };
}

/* ============================================================
   EXTRACT SERVICES
============================================================ */

function extractServices(
  data: any
) {
  if (!isObject(data)) {
    return [];
  }

  let root =
    data;

  const rootKeys =
    Object.keys(root);

  const countryWrapper =
    rootKeys.length === 1 &&
    isObject(
      root[rootKeys[0]]
    ) &&
    !hasPriceFields(
      root[rootKeys[0]]
    ) &&
    !looksLikeOperatorMap(
      root[rootKeys[0]]
    );

  if (
    countryWrapper
  ) {
    root =
      root[rootKeys[0]];
  }

  const map =
    new Map<
      string,
      any
    >();

  for (
    const [
      productKey,
      productValue
    ] of Object.entries(root)
  ) {
    const code =
      safeString(
        productKey
      ).toLowerCase();

    if (!code) {
      continue;
    }

    const isProduct =
      hasPriceFields(
        productValue
      ) ||
      hasStockFields(
        productValue
      ) ||
      looksLikeOperatorMap(
        productValue
      );

    if (!isProduct) {
      continue;
    }

    if (
      !map.has(code)
    ) {
      map.set(
        code,
        normalizeService(
          code,
          productValue
        )
      );
    }
  }

  return Array.from(
    map.values()
  ).sort(
    (a, b) =>
      String(
        a.name
      ).localeCompare(
        String(
          b.name
        )
      )
  );
}

/* ============================================================
   SERVICES
============================================================ */

async function getServices(
  country: string
) {
  const key =
    safeString(
      country
    ).toLowerCase();

  if (!key) {
    throw new FiveSimError(
      "Country is required."
    );
  }

  const data =
    await fiveSimRequest(
      `/v1/guest/prices?country=${encodeURIComponent(
        key
      )}`,
      {
        authenticated: false,
      }
    );

  return extractServices(
    data
  );
}

/* ============================================================
   PROVIDER PRICE
============================================================ */

function providerPriceUSD(
  item: any
) {
  if (!isObject(item)) {
    return 0;
  }

  const values = [
    item.cost,
    item.price,
    item.Price,
    item.rate,
    item.USD,
  ];

  for (
    const value of values
  ) {
    const n =
      Number(value);

    if (
      Number.isFinite(n) &&
      n > 0
    ) {
      return n;
    }
  }

  return 0;
}

/* ============================================================
   STOCK
============================================================ */

function stockValue(
  item: any
) {
  if (!isObject(item)) {
    return 0;
  }

  return numberValue(
    item.Qty ??
      item.qty ??
      item.count ??
      item.stock ??
      item.quantity ??
      item.available ??
      0
  );
}

/* ============================================================
   FIND COUNTRY DATA
============================================================ */

function findCountryData(
  data: any,
  country: string
) {
  if (!isObject(data)) {
    return null;
  }

  const wanted =
    safeString(
      country
    ).toLowerCase();

  for (
    const [
      key,
      value
    ] of Object.entries(data)
  ) {
    if (
      String(
        key
      ).toLowerCase() ===
      wanted
    ) {
      return value;
    }

    if (
      isObject(value)
    ) {
      const valueCountry =
        safeString(
          value.iso ||
            value.iso2 ||
            value.code ||
            value.key ||
            value.country
        ).toLowerCase();

      if (
        valueCountry ===
        wanted
      ) {
        return value;
      }
    }
  }

  return null;
}

/* ============================================================
   FIND PRODUCT DATA
============================================================ */

function findProductData(
  data: any,
  product: string
) {
  if (!isObject(data)) {
    return null;
  }

  const wanted =
    safeString(
      product
    ).toLowerCase();

  for (
    const [
      key,
      value
    ] of Object.entries(data)
  ) {
    if (
      String(
        key
      ).toLowerCase() ===
      wanted
    ) {
      return value;
    }
  }

  return null;
}

/* ============================================================
   EXTRACT SERVERS / OPERATORS
============================================================ */

function extractServers(
  data: any,
  country: string,
  product: string
) {
  const result: any[] = [];

  if (!isObject(data)) {
    return result;
  }

  let countryData =
    findCountryData(
      data,
      country
    );

  if (
    !isObject(countryData)
  ) {
    countryData =
      data;
  }

  let productData =
    findProductData(
      countryData,
      product
    );

  if (
    !isObject(productData)
  ) {
    if (
      looksLikeOperatorMap(
        countryData
      ) ||
      hasPriceFields(
        countryData
      ) ||
      hasStockFields(
        countryData
      )
    ) {
      productData =
        countryData;
    }
  }

  if (
    !isObject(productData)
  ) {
    return result;
  }

  if (
    hasPriceFields(
      productData
    )
  ) {
    const price =
      providerPriceUSD(
        productData
      );

    const stock =
      stockValue(
        productData
      );

    if (
      price > 0
    ) {
      result.push({
        id: "any",
        server_id: "any",
        operator: "any",
        name: "Any",
        label: "Any",
        stock,
        provider_price_usd:
          price,
        raw:
          productData,
      });
    }
  }

  for (
    const [
      operatorKey,
      value
    ] of Object.entries(
      productData
    )
  ) {
    if (
      !isObject(value)
    ) {
      continue;
    }

    if (
      !hasPriceFields(value) &&
      !hasStockFields(value)
    ) {
      continue;
    }

    const price =
      providerPriceUSD(
        value
      );

    const stock =
      stockValue(
        value
      );

    if (
      price <= 0 &&
      stock <= 0
    ) {
      continue;
    }

    const operator =
      safeString(
        operatorKey,
        "any"
      ).toLowerCase();

    result.push({
      id: operator,
      server_id: operator,
      operator,
      name:
        operator === "any"
          ? "Any"
          : operator,
      label:
        operator === "any"
          ? "Any"
          : operator,
      stock,
      provider_price_usd:
        price,
      raw:
        value,
    });
  }

  const unique =
    new Map<
      string,
      any
    >();

  for (
    const row of result
  ) {
    const key =
      safeString(
        row.operator
      ).toLowerCase();

    if (!key) {
      continue;
    }

    const existing =
      unique.get(key);

    if (
      !existing ||
      (
        numberValue(
          row.stock
        ) >
        numberValue(
          existing.stock
        )
      )
    ) {
      unique.set(
        key,
        row
      );
    }
  }

  return Array.from(
    unique.values()
  );
}

/* ============================================================
   FX
============================================================ */

async function getExchangeRate() {
  const sources = [
    async () => {
      const response =
        await fetch(
          "https://open.er-api.com/v6/latest/USD"
        );

      const data =
        await response.json();

      const rate =
        Number(
          data?.rates?.NGN
        );

      if (
        !Number.isFinite(rate) ||
        rate <= 0
      ) {
        throw new Error(
          "Invalid FX rate."
        );
      }

      return rate;
    },

    async () => {
      const response =
        await fetch(
          "https://api.frankfurter.app/latest?from=USD&to=NGN"
        );

      const data =
        await response.json();

      const rate =
        Number(
          data?.rates?.NGN
        );

      if (
        !Number.isFinite(rate) ||
        rate <= 0
      ) {
        throw new Error(
          "Invalid FX rate."
        );
      }

      return rate;
    },
  ];

  for (
    const source of sources
  ) {
    try {
      return await source();
    } catch {
      continue;
    }
  }

  throw new FiveSimError(
    "Unable to get the current USD/NGN exchange rate.",
    502
  );
}

/* ============================================================
   MARKUP
============================================================ */

async function getMarkupPercent(
  countryKeyValue: string,
  serviceCode: string
) {
  const country =
    safeString(
      countryKeyValue
    ).toLowerCase();

  const service =
    safeString(
      serviceCode
    ).toLowerCase();

  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from(
        "virtual_number_markup_rules"
      )
      .select(
        "country_key,service_code,markup_percent,is_active,server"
      )
      .eq(
        "server",
        "fivesim"
      )
      .eq(
        "is_active",
        true
      );

  if (error) {
    console.error(
      "5SIM markup query error:",
      error.message
    );

    return DEFAULT_MARKUP_PERCENT;
  }

  const rows =
    Array.isArray(data)
      ? data
      : [];

  const equal =
    (
      value: any,
      wanted: string
    ) =>
      safeString(value)
        .toLowerCase() ===
      wanted;

  const all =
    (value: any) => {
      const v =
        safeString(value)
          .toLowerCase();

      return (
        !v ||
        v === "*" ||
        v === "all"
      );
    };

  const exact =
    rows.find(
      row =>
        equal(
          row.country_key,
          country
        ) &&
        equal(
          row.service_code,
          service
        )
    );

  if (exact) {
    return numberValue(
      exact.markup_percent,
      DEFAULT_MARKUP_PERCENT
    );
  }

  const countryOverall =
    rows.find(
      row =>
        equal(
          row.country_key,
          country
        ) &&
        all(
          row.service_code
        )
    );

  if (countryOverall) {
    return numberValue(
      countryOverall.markup_percent,
      DEFAULT_MARKUP_PERCENT
    );
  }

  const serviceOverall =
    rows.find(
      row =>
        all(
          row.country_key
        ) &&
        equal(
          row.service_code,
          service
        )
    );

  if (serviceOverall) {
    return numberValue(
      serviceOverall.markup_percent,
      DEFAULT_MARKUP_PERCENT
    );
  }

  const globalOverall =
    rows.find(
      row =>
        all(
          row.country_key
        ) &&
        all(
          row.service_code
        )
    );

  if (globalOverall) {
    return numberValue(
      globalOverall.markup_percent,
      DEFAULT_MARKUP_PERCENT
    );
  }

  return DEFAULT_MARKUP_PERCENT;
}

/* ============================================================
   CUSTOMER PRICE
============================================================ */

function calculateCustomerPrice(
  providerUSD: number,
  fxRate: number,
  markupPercent: number
) {
  const providerNGN =
    providerUSD *
    fxRate;

  const customer =
    providerNGN *
    (
      1 +
      markupPercent / 100
    );

  return {
    provider_cost_usd:
      providerUSD,

    exchange_rate:
      fxRate,

    provider_cost_ngn:
      providerNGN,

    markup_percent:
      markupPercent,

    customer_price_ngn:
      Math.ceil(
        customer
      ),
  };
}

/* ============================================================
   PRICE DATA
============================================================ */

async function getPriceData(
  country: string,
  product: string
) {
  return await fiveSimRequest(
    `/v1/guest/prices?country=${encodeURIComponent(
      country
    )}&product=${encodeURIComponent(
      product
    )}`,
    {
      authenticated: false,
    }
  );
}

/* ============================================================
   SERVERS
============================================================ */

async function getServers(
  country: string,
  product: string
) {
  const countryKeyValue =
    safeString(
      country
    ).toLowerCase();

  const productCode =
    safeString(
      product
    ).toLowerCase();

  if (
    !countryKeyValue ||
    !productCode
  ) {
    throw new FiveSimError(
      "Country and service are required."
    );
  }

  const data =
    await getPriceData(
      countryKeyValue,
      productCode
    );

  const servers =
    extractServers(
      data,
      countryKeyValue,
      productCode
    );

  const fxRate =
    await getExchangeRate();

  const markup =
    await getMarkupPercent(
      countryKeyValue,
      productCode
    );

  const priced =
    servers.map(
      server => {
        const pricing =
          calculateCustomerPrice(
            numberValue(
              server.provider_price_usd
            ),
            fxRate,
            markup
          );

        return {
          ...server,

          provider_cost_usd:
            pricing.provider_cost_usd,

          exchange_rate:
            pricing.exchange_rate,

          provider_cost_ngn:
            pricing.provider_cost_ngn,

          markup_percent:
            pricing.markup_percent,

          customer_price_ngn:
            pricing.customer_price_ngn,
        };
      }
    );

  return {
    servers: priced,
    exchange_rate:
      fxRate,
    markup_percent:
      markup,
  };
}

/* ============================================================
   WALLET
============================================================ */

async function getWallet(
  userId: string
) {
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
      .limit(1);

  if (error) {
    console.error(
      "5SIM wallet read error:",
      {
        message:
          error.message,
        code:
          error.code,
        details:
          error.details,
        hint:
          error.hint,
      }
    );

    throw new FiveSimError(
      `Wallet error: ${error.message}${
        error.code
          ? ` (${error.code})`
          : ""
      }`,
      500
    );
  }

  const row =
    Array.isArray(data) &&
    data.length
      ? data[0]
      : null;

  return {
    balance:
      numberValue(
        row?.balance,
        0
      ),
  };
}

/* ============================================================
   PROFILE
============================================================ */

async function getProfile() {
  return await fiveSimRequest(
    "/v1/user/profile",
    {
      authenticated: true,
    }
  );
}

/* ============================================================
   PROVIDER BALANCE
============================================================ */

function getProviderBalance(
  profile: any
) {
  const values = [
    profile?.balance,
    profile?.user?.balance,
    profile?.data?.balance,
  ];

  for (
    const value of values
  ) {
    const n =
      Number(value);

    if (
      Number.isFinite(n)
    ) {
      return n;
    }
  }

  return null;
}

/* ============================================================
   LOCAL ORDER
============================================================ */

async function getLocalOrder(
  userId: string,
  orderId: number
) {
  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from(
        "virtual_number_orders"
      )
      .select("*")
      .eq(
        "id",
        orderId
      )
      .eq(
        "user_id",
        userId
      )
      .eq(
        "server",
        "fivesim"
      )
      .maybeSingle();

  if (error) {
    throw new FiveSimError(
      "Unable to find this order.",
      500
    );
  }

  if (!data) {
    throw new FiveSimError(
      "Order not found.",
      404
    );
  }

  return data;
}

/* ============================================================
   PROVIDER ORDER ID
============================================================ */

function providerOrderId(
  localOrder: any
) {
  const value =
    safeString(
      localOrder?.numpool_order_id
    );

  if (
    value.startsWith(
      "fivesim:"
    )
  ) {
    return value.substring(
      8
    );
  }

  return value;
}

/* ============================================================
   BUY
============================================================ */

async function buyNumber(
  req: Request,
  payload: any
) {
  /*
   * FIX:
   * Get the authenticated Supabase client
   * as well as the user.
   */
  const {
    user,
    client
  } =
    await getUser(req);

  const country =
    safeString(
      payload?.country
    ).toLowerCase();

  const product =
    safeString(
      payload?.product ||
        payload?.service ||
        payload?.service_code
    ).toLowerCase();

  let operator =
    safeString(
      payload?.operator ||
        payload?.server ||
        "any"
    ).toLowerCase();

  if (
    !country ||
    !product
  ) {
    throw new FiveSimError(
      "Country and service are required."
    );
  }

  if (!operator) {
    operator = "any";
  }

  const priceData =
    await getPriceData(
      country,
      product
    );

  const serverRows =
    extractServers(
      priceData,
      country,
      product
    );

  let selected =
    serverRows.find(
      row =>
        safeString(
          row.operator
        ).toLowerCase() ===
        operator
    );

  if (
    !selected &&
    operator === "any"
  ) {
    selected =
      serverRows.find(
        row =>
          numberValue(
            row.stock
          ) > 0
      ) ||
      serverRows[0];
  }

  if (!selected) {
    throw new FiveSimError(
      "That server is no longer available."
    );
  }

  const providerUSD =
    numberValue(
      selected.provider_price_usd
    );

  if (
    providerUSD <= 0
  ) {
    throw new FiveSimError(
      "The provider price is currently unavailable."
    );
  }

  const fxRate =
    await getExchangeRate();

  const markup =
    await getMarkupPercent(
      country,
      product
    );

  const pricing =
    calculateCustomerPrice(
      providerUSD,
      fxRate,
      markup
    );

  /* ========================================================
     CUSTOMER WALLET CHECK
  ======================================================== */

  const wallet =
    await getWallet(
      user.id
    );

  if (
    wallet.balance <
    pricing.customer_price_ngn
  ) {
    throw new FiveSimError(
      `Insufficient balance. Please add ₦${pricing.customer_price_ngn.toLocaleString()} to your wallet.`,
      402
    );
  }

  /* ========================================================
     PROVIDER WALLET CHECK
  ======================================================== */

  const profile =
    await getProfile();

  const providerBalance =
    getProviderBalance(
      profile
    );

  if (
    providerBalance !== null &&
    providerBalance < providerUSD
  ) {
    throw new FiveSimError(
      "Number available. Please fund wallet. Contact support.",
      402
    );
  }

  /* ========================================================
     5SIM PURCHASE
  ======================================================== */

  const purchase =
    await fiveSimRequest(
      `/v1/user/buy/activation/${encodeURIComponent(
        country
      )}/${encodeURIComponent(
        operator
      )}/${encodeURIComponent(
        product
      )}`,
      {
        authenticated: true,
      }
    );

  console.log(
    "5SIM purchase response:",
    {
      id:
        purchase?.id ??
        purchase?.activation_id ??
        purchase?.order_id ??
        null,

      phonePresent:
        Boolean(
          purchase?.phone ??
          purchase?.number ??
          purchase?.phone_number
        ),

      status:
        purchase?.status ??
        null,
    }
  );

  const activationId =
    purchase?.id ??
    purchase?.activation_id ??
    purchase?.order_id;

  const number =
    purchase?.phone ??
    purchase?.number ??
    purchase?.phone_number;

  if (!activationId) {
    console.error(
      "5SIM purchase returned no activation ID:",
      purchase
    );

    throw new FiveSimError(
      "5SIM returned an invalid activation response.",
      502
    );
  }

  if (!safeString(number)) {
    console.error(
      "5SIM purchase returned no phone number:",
      purchase
    );

    try {
      await fiveSimRequest(
        `/v1/user/cancel/${encodeURIComponent(
          String(activationId)
        )}`,
        {
          authenticated: true,
        }
      );

      console.log(
        "5SIM activation cancelled because no phone number was returned:",
        activationId
      );
    } catch (rollbackError) {
      console.error(
        "5SIM rollback failed:",
        rollbackError
      );
    }

    throw new FiveSimError(
      "5SIM purchased the activation but did not return a phone number.",
      502
    );
  }

  /* ========================================================
     LOCAL DATABASE RESERVATION
  ======================================================== */

  let reservation: any;

  const rpcPayload = {
    p_service_code:
      product,

    p_service_name:
      safeString(
        payload?.service_name ||
          payload?.service ||
          product
      ),

    p_country_name:
      safeString(
        payload?.country_name ||
          country
      ),

    p_country_key:
      country,

    p_number:
      safeString(number),

    /*
     * RAW 5SIM activation ID.
     * The RPC itself adds:
     * fivesim:
     */
    p_fivesim_order_id:
      String(activationId),

    p_provider_cost_usd:
      pricing.provider_cost_usd,

    p_exchange_rate:
      pricing.exchange_rate,

    p_provider_cost_ngn:
      pricing.provider_cost_ngn,

    p_customer_price_ngn:
      pricing.customer_price_ngn,
  };

  console.log(
    "5SIM reservation attempt:",
    {
      p_service_code:
        rpcPayload.p_service_code,

      p_service_name:
        rpcPayload.p_service_name,

      p_country_name:
        rpcPayload.p_country_name,

      p_country_key:
        rpcPayload.p_country_key,

      p_number:
        rpcPayload.p_number
          ? "[number-present]"
          : "[number-missing]",

      p_fivesim_order_id:
        rpcPayload.p_fivesim_order_id,

      p_provider_cost_usd:
        rpcPayload.p_provider_cost_usd,

      p_exchange_rate:
        rpcPayload.p_exchange_rate,

      p_provider_cost_ngn:
        rpcPayload.p_provider_cost_ngn,

      p_customer_price_ngn:
        rpcPayload.p_customer_price_ngn,
    }
  );

  try {
    /*
     * ======================================================
     * THE ONLY IMPORTANT FIX:
     *
     * BEFORE:
     *
     * await supabaseAdmin.rpc(...)
     *
     * NOW:
     *
     * await client.rpc(...)
     *
     * 
     * client carries the customer's JWT,
     * so auth.uid() inside the RPC is the
     * actual logged-in customer.
     * ======================================================
     */

    const {
      data,
      error
    } =
      await client.rpc(
        "reserve_fivesim_virtual_number",
        rpcPayload
      );

    if (error) {
      console.error(
        "reserve_fivesim_virtual_number FAILED:",
        {
          message:
            error.message,
          code:
            error.code,
          details:
            error.details,
          hint:
            error.hint,
        }
      );

      throw new FiveSimError(
        `Database reservation failed: ${error.message}${
          error.code
            ? ` [${error.code}]`
            : ""
        }`,
        500
      );
    }

    if (!data) {
      console.error(
        "reserve_fivesim_virtual_number returned no data."
      );

      throw new FiveSimError(
        "Database reservation returned no order.",
        500
      );
    }

    reservation =
      data;

    console.log(
      "5SIM local reservation successful:",
      {
        reservation,
      }
    );

  } catch (error) {

    console.error(
      "5SIM LOCAL RESERVATION ERROR:",
      error
    );

    /*
     * The provider purchase already succeeded,
     * so cancel it if our local reservation failed.
     */
    try {
      await fiveSimRequest(
        `/v1/user/cancel/${encodeURIComponent(
          String(activationId)
        )}`,
        {
          authenticated: true,
        }
      );

      console.log(
        "5SIM provider activation cancelled successfully:",
        activationId
      );

    } catch (rollbackError) {

      console.error(
        "5SIM rollback failed:",
        rollbackError
      );
    }

    if (
      error instanceof FiveSimError
    ) {
      throw error;
    }

    const message =
      error instanceof Error
        ? error.message
        : String(error);

    throw new FiveSimError(
      `Database reservation failed: ${message}`,
      500
    );
  }

  /* ========================================================
     SUCCESS
  ======================================================== */

  return {
    success: true,

    message:
      "Number successfully purchased.",

    order_id:
      reservation?.order_id ??
      reservation?.id ??
      null,

    fivesim_order_id:
      String(
        activationId
      ),

    number:
      number || null,

    country,
    product,
    operator,

    provider_cost_usd:
      pricing.provider_cost_usd,

    exchange_rate:
      pricing.exchange_rate,

    provider_cost_ngn:
      pricing.provider_cost_ngn,

    markup_percent:
      pricing.markup_percent,

    customer_price_ngn:
      pricing.customer_price_ngn,
  };
}

/* ============================================================
   CHECK
============================================================ */

async function checkOrder(
  req: Request,
  payload: any
) {
  const {
    user
  } =
    await getUser(req);

  const localId =
    Number(
      payload?.order_id
    );

  if (
    !Number.isFinite(localId) ||
    localId <= 0
  ) {
    throw new FiveSimError(
      "Invalid order ID."
    );
  }

  const localOrder =
    await getLocalOrder(
      user.id,
      localId
    );

  const providerId =
    providerOrderId(
      localOrder
    );

  if (!providerId) {
    throw new FiveSimError(
      "5SIM order ID is missing."
    );
  }

  const providerOrder =
    await fiveSimRequest(
      `/v1/user/check/${encodeURIComponent(
        providerId
      )}`,
      {
        authenticated: true,
      }
    );

  const providerStatus =
    safeString(
      providerOrder?.status
    ).toUpperCase();

  let localStatus =
    "waiting";

  if (
    providerStatus ===
    "RECEIVED"
  ) {
    localStatus =
      "received";
  } else if (
    providerStatus ===
    "FINISHED"
  ) {
    localStatus =
      "finished";
  } else if (
    providerStatus ===
      "CANCELED" ||
    providerStatus ===
      "CANCELLED" ||
    providerStatus ===
      "TIMEOUT" ||
    providerStatus ===
      "BANNED"
  ) {
    localStatus =
      "cancelled";
  }

  const sms =
    providerOrder?.sms;

  let otp =
    localOrder?.otp_code ||
    null;

  if (
    Array.isArray(sms) &&
    sms.length
  ) {
    const latest =
      sms[
        sms.length - 1
      ];

    otp =
      latest?.code ??
      latest?.text ??
      otp;
  }

  const update: Record<
    string,
    any
  > = {
    status:
      localStatus,
  };

  if (otp) {
    update.otp_code =
      String(otp);
  }

  const providerNumber =
    providerOrder?.phone ??
    providerOrder?.number;

  if (providerNumber) {
    update.number =
      String(
        providerNumber
      );
  }

  const {
    data,
    error
  } =
    await supabaseAdmin
      .from(
        "virtual_number_orders"
      )
      .update(update)
      .eq(
        "id",
        localId
      )
      .eq(
        "user_id",
        user.id
      )
      .select()
      .single();

  if (error) {
    throw new FiveSimError(
      "Unable to update the local order.",
      500
    );
  }

  return {
    success: true,
    order: data,
    provider_order:
      providerOrder,
  };
}

/* ============================================================
   CANCEL
============================================================ */

async function cancelOrder(
  req: Request,
  payload: any
) {
  const {
    user
  } =
    await getUser(req);

  const localId =
    Number(
      payload?.order_id
    );

  if (
    !Number.isFinite(localId) ||
    localId <= 0
  ) {
    throw new FiveSimError(
      "Invalid order ID."
    );
  }

  const localOrder =
    await getLocalOrder(
      user.id,
      localId
    );

  const providerId =
    providerOrderId(
      localOrder
    );

  if (!providerId) {
    throw new FiveSimError(
      "5SIM order ID is missing."
    );
  }

  const provider =
    await fiveSimRequest(
      `/v1/user/cancel/${encodeURIComponent(
        providerId
      )}`,
      {
        authenticated: true,
      }
    );

  const {
    data,
    error
  } =
    await supabaseAdmin.rpc(
      "cancel_virtual_number_and_refund",
      {
        p_order_id:
          localId,

        p_user_id:
          user.id,
      }
    );

  if (error) {
    throw new FiveSimError(
      "Provider cancelled the number, but the local refund could not be completed automatically. Contact support.",
      500
    );
  }

  return {
    success: true,

    message:
      "Number cancelled and refund processed.",

    order: data,
    provider,
  };
}

/* ============================================================
   ORDERS
============================================================ */

async function getOrders(
  req: Request
) {
  const {
    user
  } =
    await getUser(req);

  const {
    data,
    error
  } =
    await supabaseAdmin
      .from(
        "virtual_number_orders"
      )
      .select("*")
      .eq(
        "user_id",
        user.id
      )
      .eq(
        "server",
        "fivesim"
      )
      .order(
        "created_at",
        {
          ascending: false,
        }
      );

  if (error) {
    throw new FiveSimError(
      "Unable to load orders.",
      500
    );
  }

  return {
    success: true,
    orders:
      data || [],
  };
}

/* ============================================================
   WALLET ACTION
============================================================ */

async function walletAction(
  req: Request
) {
  const {
    user
  } =
    await getUser(req);

  return {
    success: true,

    wallet:
      await getWallet(
        user.id
      ),
  };
}

/* ============================================================
   EXCHANGE
============================================================ */

async function exchangeRateAction() {
  return {
    success: true,

    exchange_rate:
      await getExchangeRate(),
  };
}

/* ============================================================
   ADMIN
============================================================ */

async function requireAdmin(
  req: Request
) {
  const {
    user
  } =
    await getUser(req);

  const {
    data,
    error
  } =
    await supabaseAdmin
      .from("admin_users")
      .select("user_id")
      .eq(
        "user_id",
        user.id
      )
      .maybeSingle();

  if (
    error ||
    !data
  ) {
    throw new FiveSimError(
      "Admin access required.",
      403
    );
  }

  return user;
}

/* ============================================================
   MARKUP
============================================================ */

async function markupAction(
  req: Request,
  payload: any
) {
  await requireAdmin(req);

  const action =
    safeString(
      payload?.markup_action
    ).toLowerCase();

  if (
    action === "list"
  ) {
    const {
      data,
      error
    } =
      await supabaseAdmin
        .from(
          "virtual_number_markup_rules"
        )
        .select("*")
        .eq(
          "server",
          "fivesim"
        )
        .order(
          "created_at",
          {
            ascending: false,
          }
        );

    if (error) {
      throw new FiveSimError(
        error.message,
        500
      );
    }

    return {
      success: true,
      rules:
        data || [],
    };
  }

  if (
    action === "upsert"
  ) {
    const country =
      payload?.country_key
        ? safeString(
            payload.country_key
          ).toLowerCase()
        : null;

    const service =
      payload?.service_code
        ? safeString(
            payload.service_code
          ).toLowerCase()
        : null;

    const markup =
      Number(
        payload?.markup_percent
      );

    if (
      !Number.isFinite(markup) ||
      markup < 0
    ) {
      throw new FiveSimError(
        "Invalid markup percentage."
      );
    }

    const row = {
      server:
        "fivesim",

      country_key:
        country,

      service_code:
        service,

      markup_percent:
        markup,

      is_active:
        true,
    };

    const {
      data,
      error
    } =
      await supabaseAdmin
        .from(
          "virtual_number_markup_rules"
        )
        .upsert(
          row,
          {
            onConflict:
              "server,country_key,service_code",
          }
        )
        .select()
        .single();

    if (error) {
      throw new FiveSimError(
        error.message,
        500
      );
    }

    return {
      success: true,
      rule: data,
    };
  }

  if (
    action === "delete"
  ) {
    const id =
      Number(
        payload?.id
      );

    if (
      !Number.isFinite(id)
    ) {
      throw new FiveSimError(
        "Invalid markup rule ID."
      );
    }

    const {
      error
    } =
      await supabaseAdmin
        .from(
          "virtual_number_markup_rules"
        )
        .delete()
        .eq(
          "id",
          id
        )
        .eq(
          "server",
          "fivesim"
        );

    if (error) {
      throw new FiveSimError(
        error.message,
        500
      );
    }

    return {
      success: true,
    };
  }

  throw new FiveSimError(
    "Invalid markup action."
  );
}

/* ============================================================
   MAIN
============================================================ */

Deno.serve(
  async (
    req: Request
  ) => {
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

    if (
      req.method !==
      "POST"
    ) {
      return json(
        {
          success: false,
          error:
            "POST requests only.",
        },
        405
      );
    }

    try {
      const body =
        await req.json();

      const action =
        safeString(
          body?.action
        ).toLowerCase();

      switch (action) {

        case "countries": {
          const countries =
            await getCountries();

          return json({
            success: true,
            countries,
          });
        }

        case "services": {
          const country =
            safeString(
              body?.country
            );

          const services =
            await getServices(
              country
            );

          return json({
            success: true,
            services,
          });
        }

        case "servers":
        case "prices": {
          const country =
            safeString(
              body?.country
            );

          const product =
            safeString(
              body?.product ||
                body?.service ||
                body?.service_code
            );

          const result =
            await getServers(
              country,
              product
            );

          return json({
            success: true,
            ...result,
          });
        }

        case "buy": {
          return json(
            await buyNumber(
              req,
              body
            )
          );
        }

        case "check": {
          return json(
            await checkOrder(
              req,
              body
            )
          );
        }

        case "cancel": {
          return json(
            await cancelOrder(
              req,
              body
            )
          );
        }

        case "orders": {
          return json(
            await getOrders(
              req
            )
          );
        }

        case "wallet": {
          return json(
            await walletAction(
              req
            )
          );
        }

        case "profile": {
          const profile =
            await getProfile();

          return json({
            success: true,
            profile,
          });
        }

        case "exchange_rate": {
          return json(
            await exchangeRateAction()
          );
        }

        case "markup": {
          return json(
            await markupAction(
              req,
              body
            )
          );
        }

        default:
          throw new FiveSimError(
            "Unknown action."
          );
      }
    } catch (error) {
      console.error(
        "fivesim-api error:",
        error
      );

      if (
        error instanceof
        FiveSimError
      ) {
        return json(
          {
            success: false,
            error:
              error.message,
          },
          error.status
        );
      }

      return json(
        {
          success: false,
          error:
            error instanceof Error
              ? error.message
              : "Something went wrong.",
        },
        500
      );
    }
  }
);
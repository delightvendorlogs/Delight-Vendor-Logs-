# Delight Vendor Logs — Supabase backup inventory

- Supabase project: `hkfhehbhmucymusaytoe`
- GitHub repository: `delightvendorlogs/Delight-Vendor-Logs-`
- Live database inventory: 72 public tables, 90 app SQL functions, 40 triggers, 101 RLS policies, 1 cron job.
- Live Supabase Edge Functions: 28.
- Live migration records: 57.
- Storage buckets: ai-results, dashboard-banners, email-assets, kyc-uploads, notification-images, product-images, support-chat-images.
- Current live Storage object count observed: 97.

## Export status
A separate backup branch was created from `main`: `backup/supabase-live-export-2026-12-07`.
The live-function source export has started. The following live function source folders were exported under `backend-backup/supabase-live/functions/`: boosting-api, email-centre, email-inbound-webhook, fivesim-api, paystack_webhook, support-chat-alerts, verify_logs_paystack_payment, virtual-sms-api, xclusive-mail-api.
This is **not yet a complete backup**: 19 live Edge Functions remain to be exported. Database schema, RLS policies, SQL function definitions, trigger definitions, cron definitions, Auth users, Storage file bytes, and runtime secrets have not yet been exported.

No production project, production data, keys, or main branch were changed. Runtime secret values must never be committed to GitHub.


## Cloudflare backend preparation
A separate, health-only Worker scaffold has been added under `cloudflare-api/` for deployment as `delight-vendor-logs-api` from this backup branch. It is not connected to D1 and contains no customer or business routes. It is intentionally separate from the existing static-assets Worker. No production deployment or live website setting was changed.

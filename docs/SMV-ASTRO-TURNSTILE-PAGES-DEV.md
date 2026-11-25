# SMV ASTRO Turnstile — Pages production rollout

This first rollout intentionally enables Turnstile only when the frontend hostname is exactly
`smvastroservices.pages.dev`. It does not enable Turnstile on `.in`, Horoscope, or Calendar.

## Cloudflare configuration

1. Create a Turnstile widget in Cloudflare with hostname `smvastroservices.pages.dev`,
   Managed mode, and the Sitekey stored in `public/smvastro.mjs`.
2. Set the Secret Key on the **production backend Worker**; never commit it or place it
   in browser code:

   ```sh
   npx wrangler secret put TURNSTILE_SECRET_KEY --config cloudflare/backend-api/wrangler.production.jsonc
   ```

3. Deploy the production Worker from the merged main source using the production config. The verification
   endpoint is `POST /api/security/turnstile/verify` on
   `smvastroservices.astroservices.workers.dev`.
4. The enforced Content-Security-Policy for the Pages host must allow
   `https://challenges.cloudflare.com` in `script-src`, `frame-src`, and
   `connect-src`. Add only those origins to the existing policy; do not replace or
   weaken the existing policy.

## Scope and test caution

`smvastroservices.pages.dev` is a production Pages alias, not an isolated Firebase
staging app. Its existing Login/Register flows still use the production Firebase
project and existing Render backend. Turnstile verification itself uses the staging
Worker. Do not use a real registration for preview testing unless that production
account effect is intended.

The verifier accepts only requests from the exact Pages origin and only Siteverify
responses whose hostname is `smvastroservices.pages.dev` and action is `smv_auth`.

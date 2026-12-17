# Little Heaven admin

The admin is deployed at https://d2i1pyauryngu7.cloudfront.net for the selected
EC2/CloudFront staging deployment, using Razorpay Test Mode.
The deployed portal uses `/api/v1` on its own HTTPS origin. This allows the
production bundle to be built before CloudFront assigns a hostname.

## Development and verification

Use Node 22.12+ and install the locked dependencies. On Windows, use `npm.cmd`
if PowerShell blocks the npm script.

```powershell
npm.cmd ci
npm.cmd test
$env:NEXT_PUBLIC_API_BASE_URL = '/api/v1'
npm.cmd run build
npm.cmd run test:browser
```

The browser check uses installed Chrome on Windows. Set `LH_CHROME_PATH` for
another Chrome/Chromium location. Linux CI installs Chromium through
`playwright-core` before running the same check. The production-browser test
uses synthetic API responses and never sends OTPs, provider messages or payments.

For local work, run `npm.cmd run dev`. Vite defaults to
`http://localhost:8000/api/v1` in development. The backend must also be running.
Development access is gated by the backend's development-only authentication
setting. The current local API retains its original SQLite database and supports
both `http://localhost:5173` and `http://127.0.0.1:5173`.

## Hosted behavior

- Production builds default to the same-origin API. Explicit API overrides
  require public HTTPS and `/api/v1`; loopback, private and placeholder URLs fail
  the build. `out/` records the selected public configuration.
- Hosted sign-in requires a username and password.
  The backend verifies role and session state. Finance accounts have Payments
  and Analytics navigation; direct operational URLs are also blocked by the
  UI, and every API keeps its server-side role enforcement.
- Sign-out clears browser tokens and revokes the server session. In-flight
  refreshes cannot restore a signed-out session or replace a newer account.
  If server revocation cannot be confirmed, the signed-out screen says so.
- Sessions are reverified after reload. Errors, expired sessions and unknown
  routes have recovery paths. Validation responses do not echo submitted inputs.
- Private employee documents download through the authenticated API origin,
  with no-store headers and UTF-8 filenames. They do not redirect browser fetches
  to S3. Operations/System Admin retain document access; Finance does not.
- Subscriptions use actual booked end dates and support renamed monthly plans.
  Maps are optional; the address list works without a key. A browser Maps key
  must be restricted to the deployed website/API in Google Cloud before use.

Use [the admin release record](../deployment/ADMIN_RELEASE_2026-11-13.md) for
tested scope and remaining acceptance. Real hosted Chrome/sign-in/navigation/logout
checks pass; see [hosted staging evidence](../deployment/AWS_HOSTED_STAGING_2026-11-13.md).
Operator enrollment and signed mobile/provider workflows remain.

## API routes (Next.js + MongoDB)

Route handlers under `app/api/v1` implement the admin API on MongoDB Atlas (`MONGODB_URI`,
`MONGODB_DB`; collections mirror the former tables, with string-UUID `_id`s and lowercase enum values).
Sign-in is username + password (`ADMIN_LOGIN_EMAIL`, `ADMIN_PASSWORD_HASH`); JWT access tokens
with rotating refresh sessions are stored in the `sessions` collection.

Not ported yet (return 501): employee create/update and document download, refunds and
settlement import, home cameras, account-deletion review.

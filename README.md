# Digital Hub

Digital Hub is a Next.js application for a digital services marketplace, a software catalog, and a credits-based wallet.

## Requirements

- Node.js 24 or later
- PostgreSQL

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL` to a PostgreSQL database you control.
3. Generate the Prisma client with `npm run db:generate`.
4. Apply migrations with `npm run db:migrate`.
5. Seed the initial platform settings and supported platforms with `npm run db:seed`.
6. Set `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_EMAIL`, and a strong `INITIAL_ADMIN_PASSWORD` in `.env.local`, then run `npm run db:admin` once to provision the first administrator.
7. Remove the initial-admin values from `.env.local` and start the development server with `npm run dev`.

Never commit `.env.local` or production database credentials. The seed is repeatable and does not create administrator credentials. The admin provisioning command refuses to create another administrator once one exists; it does not print the password.

## Database commands

- `npm run db:generate` regenerates the typed Prisma client.
- `npm run db:migrate` creates/applies a development migration.
- `npm run db:deploy` applies checked-in migrations in a deployment environment.
- `npm run db:seed` inserts initial settings and platform records without overwriting existing values.
- `npm run db:studio` opens Prisma Studio.
- `npm run db:admin` creates the first administrator from the one-time `INITIAL_ADMIN_*` environment values.

Financial ledger records are append-only. Correcting a wallet transaction requires a compensating transaction; the initial PostgreSQL migration enforces this for wallet ledger rows.

## Wallet and manual payments

Administrators configure credit packages, manual payment methods, and receipt reviews in the admin area. A payment request records the package price and credit amount at submission time. Credits are deposited only when an administrator approves the request; approval, wallet ledger entry, and audit record are committed together.

Set `R2_PAYMENT_RECEIPT_BUCKET` to a bucket separate from `R2_BUCKET_NAME`. Keep this bucket private with no public domain, and use an R2 API token scoped to it with object read/write permissions. The payment form uploads receipts directly to this bucket using short-lived signed URLs; administrators retrieve them through an authenticated endpoint. Configure this private bucket's CORS separately to allow `PUT` from the exact site origin and the `Content-Type` request header. Do not expose receipt bucket credentials or URLs publicly.

After a payment is created, its temporary upload object is deleted while the private verified receipt remains attached to the payment. Expired and previously failed temporary cleanups are retried in bounded batches when another receipt upload is requested.

## Referral program

Each account has a unique referral code. Registration links use `/register?ref=CODE`; the referred account is associated at signup. The referrer earns the configured `referrals.referrer_reward_credits` after the referred user completes their first approved credit purchase. Qualification, reward ledger entry, balance credit, and audit log are committed with the payment approval, and the referral can only be rewarded once. The seed initializes the reward amount to 100 credits and the qualification policy to `FIRST_APPROVED_PURCHASE`.

## Administration

The admin overview, member/referral workspaces, services catalog, platform settings, and audit log read from PostgreSQL. Administrators can suspend or reactivate regular member accounts, flag eligible referrals for review, and edit service availability and pricing. Suspending an account revokes its active sessions.

Wallet changes are recorded as signed `ADMIN_ADJUSTMENT` ledger entries and cannot reduce a balance below zero. Registration bonuses and referrer rewards are the only editable system settings; the referral qualification policy remains read-only. Sensitive changes are written to `AuditLog` in the same transaction as the change.

## Application catalog

Published software is loaded from PostgreSQL at `/apps` and on the landing page. Administrators manage application metadata, category, visibility, screenshots, and platform-specific release records from `/admin/apps-software`. They can upload images and release files directly to Cloudflare R2 using short-lived, content-type-bound upload URLs; file bytes do not pass through the Next.js server. The admin interface supports PNG, JPEG, WebP, or AVIF images up to 10 MB and release files up to 1 GB. Release size and SHA-256 are populated from the selected file.

Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME` in `.env.local` to enable uploads. Create an R2 API token scoped to the bucket with object read/write permissions. Never prefix these secrets with `NEXT_PUBLIC_` or commit them.

Configure the bucket's [CORS policy](https://developers.cloudflare.com/r2/buckets/cors/) to allow `PUT` from your admin site's exact origin and allow the `Content-Type` request header. For example:

```json
[
  {
    "AllowedOrigins": ["https://your-site.example"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

Create a bucket-scoped [R2 API token](https://developers.cloudflare.com/r2/api/tokens/) with object read/write permissions. Enable public reads for the objects you intend to display/download and attach an [R2 custom domain](https://developers.cloudflare.com/r2/buckets/public-buckets/). Set `PUBLIC_ASSET_BASE_URL` and `PUBLIC_RELEASE_BASE_URL` to the HTTPS custom-domain root (they may be the same domain); uploaded object keys contain their own `apps/` or `releases/` path. Without the matching public URL, assets are omitted and release downloads stay unavailable even when uploads are configured.

## Authorized YouTube downloads

The video downloader accepts only channels listed in `YOUTUBE_DOWNLOAD_ALLOWED_CHANNEL_IDS`, a comma-separated list of YouTube channel IDs. Leave it empty to disable the feature. Both playlist analysis and download creation enforce this allowlist on the server; videos from other channels are not returned or queued. Downloading requires a signed-in account and uses the seeded service price of 20 credits per video.

The downloader runs `yt-dlp` and FFmpeg on the server. Ensure both are available to the Node.js process (FFmpeg enables merged video/audio formats and MP3 extraction). Set `DIGITALHUB_DATA_DIR` and `YOUTUBE_DOWNLOAD_DIRECTORY` to writable, persistent directories. This runtime uses a local SQLite task database and process-local queue, so host it on a single persistent Node.js instance; serverless or multi-instance deployments are not supported.

## Tests and performance

- `npm test` runs the unit and component test suite.
- `npm run test:coverage` runs the suite and reports source-wide V8 coverage in the terminal and `coverage/`.
- `npm run test:performance` benchmarks progress parsing, playlist normalization, task listing, and weighted progress updates. Compare results on the same machine; the benchmark reports throughput and latency without enforcing hardware-dependent thresholds.

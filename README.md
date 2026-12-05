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

## Application catalog

Published software is loaded from PostgreSQL at `/apps` and on the landing page. Administrators manage application metadata, category, visibility, screenshots, and platform-specific release records from `/admin/apps-software`. They can upload images and release files directly to Cloudflare R2 using short-lived, content-type-bound upload URLs; file bytes do not pass through the Next.js server. The admin interface supports PNG, JPEG, WebP, or AVIF images up to 10 MB and release files up to 1 GB. Release size and SHA-256 are populated from the selected file.

Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME` in `.env.local` to enable uploads. Create an R2 API token scoped to the bucket with object read/write permissions. Never prefix these secrets with `NEXT_PUBLIC_` or commit them.

Configure the bucket's CORS policy to allow `PUT` from your admin site's exact origin and allow the `Content-Type` request header. For example:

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

Enable public reads for the objects you intend to display/download and attach an R2 custom domain. Set `PUBLIC_ASSET_BASE_URL` and `PUBLIC_RELEASE_BASE_URL` to the HTTPS custom-domain root (they may be the same domain); uploaded object keys contain their own `apps/` or `releases/` path. Without the matching public URL, assets are omitted and release downloads stay unavailable even when uploads are configured.

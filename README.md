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

Published software is loaded from PostgreSQL at `/apps` and on the landing page. Administrators manage application metadata, category, visibility, screenshots, and platform-specific release records from `/admin/apps-software`. Screenshot and release forms store safe object keys only; upload transport and bucket permissions must be configured separately.

Set `PUBLIC_ASSET_BASE_URL` to a public, read-only object-storage prefix for icons and screenshots. Set `PUBLIC_RELEASE_BASE_URL` to a public, read-only prefix for downloadable application releases. Both URLs must use HTTPS in production. Leave them unset until those public storage prefixes are ready; the UI will not expose nonfunctional download links.

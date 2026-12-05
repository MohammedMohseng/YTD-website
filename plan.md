Digital Hub Platform

Technical Architecture & Backend Implementation Specification

Project Type: Digital Services Platform & Software Showcase
Architecture: Modular Monolith
Implementation Approach: UI-First, Backend Integration
Status: UI Design Completed partly — Backend Development Pending

---

1. Project Overview

Digital Hub is a public digital platform that combines a digital services marketplace, a software and applications showcase, and a points-based user wallet.

The platform allows visitors to explore available services, browse software applications, view application screenshots and details, and download available software.

Registered users can purchase credits through manually verified payments and spend those credits on supported platform services.

The platform also provides an administrative dashboard for managing applications, software releases, services, downloads, users, payments, credit packages, referral programs, and general platform settings.

The UI/UX design is already completed. The primary development objective is to implement the backend, business logic, database integration, authentication, and API functionality while preserving the existing UI.

2. Technology Stack

Technology| Responsibility
Next.js| Application framework, routing, server-side functionality
TypeScript| Type safety
PostgreSQL| Primary relational database
Prisma ORM| Database access and schema management
Tailwind CSS| Existing UI styling
Authentication| Secure user authentication and session management
Object Storage| Application files, screenshots, and payment receipts

Use the existing project structure and installed dependencies whenever possible. Do not replace working libraries or introduce unnecessary dependencies.

3. Architecture

Use a Modular Monolith architecture.

All application modules reside within one Next.js application but maintain clear business boundaries.

Recommended modules:

src/
├── app/
│   ├── (public)/
│   ├── (auth)/
│   ├── dashboard/
│   ├── services/
│   ├── apps/
│   └── admin/
│
├── modules/
│   ├── auth/
│   ├── users/
│   ├── applications/
│   ├── platforms/
│   ├── services/
│   ├── downloads/
│   ├── wallet/
│   ├── payments/
│   ├── referrals/
│   ├── admin/
│   └── settings/
│
├── infrastructure/
│   ├── database/
│   ├── storage/
│   ├── queue/
│   └── logging/
│
├── shared/
│   ├── types/
│   ├── validation/
│   ├── errors/
│   └── utils/
│
└── lib/
    ├── prisma.ts
    └── auth.ts

prisma/
├── schema.prisma
└── migrations/

Each module should expose clear service and repository interfaces. Avoid direct access to another module's internal implementation.

4. Core Platform Modules

4.1 Authentication & Users

Implement:

- Public user registration.
- Secure login and logout.
- Password hashing.
- Session management.
- User profile management.
- Password change.
- Account status management.
- Role-based access control.

Initial roles:

- USER
- ADMIN

Requirements:

- Anyone can register.
- Each new user receives 100 free credits.
- Every user receives a unique referral code.
- Users must not access administrative routes or operations.
- Protect server-side operations, not only frontend pages.
- Use secure HTTP-only cookies for sessions.
- Never store plaintext passwords.

The initial administrator should be provisioned securely through environment-based configuration or a controlled database seed process.

Do not expose administrator credentials to client-side code.

4.2 Applications & Software Showcase

This module manages the applications published on the platform.

An application can support one or multiple platforms.

Supported platforms:

- Android
- Windows
- Linux

Application information:

- Name
- Slug
- Short description
- Full description
- Application icon
- Category
- Developer
- Status
- Featured status
- Created date

Each application can contain multiple screenshots.

Application releases must be managed separately from the main application record.

Release information:

- Application
- Platform
- Version
- Release notes
- File size
- Download file reference
- Minimum system requirements
- Release date
- Availability status

The same application may have multiple releases for different platforms.

The public application details page should retrieve:

- Application information.
- Screenshots.
- Supported platforms.
- Available releases.
- Download information.
- Related applications.

Administrative capabilities:

- Create applications.
- Edit application details.
- Delete or archive applications.
- Upload and manage screenshots.
- Add and update releases.
- Enable or disable platform-specific releases.
- Mark applications as featured.

Important: Keep application information separate from downloadable release files.

4.3 Services Management

The services module manages all digital tools offered by the platform.

Initial service categories:

- VIDEO
- PDF
- DOWNLOADS

Examples:

- Video downloader


- PDF merging.
- PDF compression.
- Other downloadable resources.

Each service should contain:

- Name
- Slug
- Description
- Category
- Points cost
- Configuration
- Availability status
- Creation date

Administrators must be able to create, edit, activate, deactivate, and manage services.

The backend must determine service prices. Never trust a points cost supplied by the frontend.

4.4 Downloads Management

Manage downloadable files independently from applications.

Each download record should contain:

- Title
- Slug
- Description
- Category
- File reference
- File size
- Version
- Points cost
- Availability status
- Creation date

Users should be able to browse downloadable resources.

The system should support configurable download access policies, such as:

- Free downloads.
- Credit-based downloads.
- One-time purchase access.

Recommended initial behavior: charge credits when a user first obtains access to a paid resource, then allow subsequent downloads according to the resource's access policy.

Store file references in the database, not the actual binary file contents.

5. Wallet & Credits System

The wallet module is responsible for all credit balance operations.

Initial registration bonus:

100 credits per new user.

Wallet functionality:

- View current balance.
- View transaction history.
- Receive registration bonuses.
- Receive referral rewards.
- Purchase credits.
- Spend credits on services.
- Receive refunds.
- Receive administrator adjustments.

5.1 Wallet Transactions

Use an immutable wallet transaction ledger.

Suggested transaction types:

- SIGNUP_BONUS
- REFERRAL_REWARD
- PURCHASE
- SERVICE_USAGE
- REFUND
- ADMIN_ADJUSTMENT
- PROMOTION

Every transaction must include:

- User ID
- Amount
- Transaction type
- Reference type
- Reference ID
- Description
- Creation timestamp

Positive amounts represent credit deposits. Negative amounts represent credit deductions.

The transaction ledger is the financial source of truth.

A cached balance may be maintained on the user record for efficient reads, but it must remain consistent with the transaction ledger.

Important requirements:

- Never allow negative balances.
- Never update or delete historical transactions.
- Correct mistakes through compensating transactions.
- Use atomic database transactions.
- Prevent duplicate credit deposits.
- Prevent duplicate deductions.
- Validate balances on the server.

The wallet module must be the only module allowed to modify credit balances.

6. Payments & Credit Packages

The platform uses manual payment verification initially.

Users purchase credit packages through available payment methods.

6.1 Credit Packages

Each package contains:

- Name
- Description
- Credit amount
- Price
- Currency
- Active status

Administrators can create, update, activate, and deactivate packages.

When a payment request is created, preserve a snapshot of the package price, currency, and credit amount.

Changes to a package must not modify existing payment requests.

6.2 Payment Methods

Administrators can manage:

- Payment method name.
- Payment logo.
- Account or transfer details.
- Payment instructions.
- Availability status.

6.3 Payment Workflow

1. User selects a credit package.
2. User selects a payment method.
3. The platform displays transfer instructions.
4. User transfers the payment externally.
5. User uploads a payment receipt.
6. A payment request is created with PENDING status.
7. Administrator reviews the receipt.
8. Administrator approves or rejects the request.
9. If approved, the wallet module deposits the package credits.
10. The payment status is updated.

Payment statuses:

- PENDING
- APPROVED
- REJECTED

Critical requirements:

- Only administrators can approve or reject payments.
- Each payment can be approved only once.
- Approval and credit deposit must happen within one atomic database transaction.
- Rejected payments must not modify wallet balances.
- Store receipts in private object storage.
- Record administrator review information.
- Maintain an audit trail for administrative actions.

7. Referral System

Every registered user receives a unique referral code and referral link.

Referral functionality:

- Generate a unique referral code.
- Accept referral codes during registration.
- Associate new users with their referrers.
- Display referral statistics.
- Track referral qualification.
- Record referral rewards.

Rules:

- Users cannot refer themselves.
- A user can only have one referrer.
- Referral ownership cannot be changed after registration.
- A referral reward must never be granted more than once.
- Suspicious referral activity should be reviewable by administrators.

Recommended reward policy:

- New users receive 100 registration credits.
- Referrers receive a configurable reward after a referred user completes their first approved credit purchase.

The referral reward amount and qualification policy must be configurable through platform settings.

8. User Dashboard

Connect the existing dashboard UI to real backend data.

Dashboard sections:

Overview

- Current credit balance.
- Recent transactions.
- Recent downloads.
- Active service tasks.
- Account information.

Wallet

- Current balance.
- Transaction history.
- Credit packages.
- Purchase history.

My Downloads

- Purchased or authorized downloads.
- Download history.
- Available download actions.

My Tasks

- Submitted service jobs.
- Processing status.
- Completed jobs.
- Failed jobs.
- Result download links.

Referral Program

- Referral code.
- Referral URL.
- Total referrals.
- Qualified referrals.
- Earned rewards.

Profile & Settings

- Personal information.
- Password management.
- Account settings.

9. Admin Dashboard

Connect the existing admin UI to secure administrative backend operations.

Administrative sections:

- Dashboard overview.
- Applications management.
- Application screenshots management.
- Application releases management.
- Platforms management.
- Categories management.
- Services management.
- Downloads management.
- Credit packages management.
- Payment methods management.
- Payment verification.
- Users management.
- Referral management.
- Wallet adjustments.
- Platform settings.
- Audit logs.

Administrative actions must be validated and authorized on the server.

Sensitive operations should generate audit log records.

10. Database Design

The initial database should include the following entities:

Entity| Purpose
User| User accounts and cached credit balance
Session| Authentication sessions, if using database sessions
Application| Application catalog
ApplicationScreenshot| Application gallery images
Platform| Supported operating systems
ApplicationRelease| Platform-specific downloadable releases
ApplicationCategory| Application classification
Service| Available digital services
ServiceUsage| User service execution records
Download| Downloadable resources
UserDownload| User access and download records
WalletTransaction| Immutable credit ledger
WalletReservation| Reserved credits for asynchronous tasks
CreditPackage| Purchasable credit packages
PaymentMethod| Available manual payment methods
Payment| Payment requests and receipt references
Referral| Referrer and referred user relationship
ReferralReward| Referral reward records
SystemSetting| Configurable platform settings
AuditLog| Administrative activity records

Use UUID identifiers where appropriate.

Use PostgreSQL BIGINT for credit amounts and Prisma Decimal for monetary values.

Add appropriate unique constraints, indexes, foreign keys, and deletion policies.

Avoid unnecessary cascading deletes on financial records.

Financial transactions, payment history, and audit records must remain historically consistent.

11. Service Execution & Background Processing

Some services may require asynchronous processing, especially video and large PDF operations.

The application should support a job-based execution model.

Suggested task statuses:

- QUEUED
- PROCESSING
- COMPLETED
- FAILED
- CANCELLED

Processing workflow:

1. Validate the user's request.
2. Determine the service price on the server.
3. Reserve the required credits.
4. Create a service usage record.
5. Submit the task to a background worker when necessary.
6. Process the task.
7. If successful, settle the reservation.
8. If failed, release the reservation and restore the available balance.
9. Save the output file reference.
10. Notify the frontend of the updated task status.

Do not perform long-running video processing inside ordinary Next.js request handlers.

The initial architecture should not require a permanently running worker for every feature.

Keep queue and worker infrastructure modular so it can be introduced when required.

For external download providers, use approved APIs and direct download URLs where the provider's terms and content rights permit them.

Do not proxy large files through the Next.js server unnecessarily.

12. File Storage

Use object storage for:

- Application icons.
- Application screenshots.
- Application release files.
- Downloadable resources.
- Payment receipts.
- Service input and output files.

Database records should store file keys or storage references, not binary contents.

Storage requirements:

- Public access for application icons and screenshots where appropriate.
- Controlled access for paid downloads.
- Private access for payment receipts.
- Temporary access URLs for protected downloads.
- File type and size validation.
- Safe file naming.
- Cleanup of expired temporary files.

Keep storage provider implementation behind a storage service interface.

13. Security Requirements

Implement:

- Server-side authentication.
- Role-based authorization.
- Input validation using shared schemas.
- Secure password hashing.
- HTTP-only secure session cookies.
- Rate limiting for sensitive endpoints.
- Protection against unauthorized file access.
- Upload validation.
- Safe handling of external URLs.
- Protection against SSRF.
- Secure environment variable management.
- Audit logs for sensitive administrative operations.

Never trust user-supplied:

- Credit amounts.
- Service prices.
- User IDs for privileged operations.
- Payment approval status.
- Administrative permissions.
- File access permissions.

14. - must have i18n translation for avey word in the website

14. UI Integration Requirements

The UI is already designed.

The implementation must focus on integrating existing screens with real backend functionality.

Strict requirements:

- Preserve existing layouts.
- Preserve existing component styling.
- Preserve responsive behavior.
- Preserve the existing design system.
- Replace mock data with real database data.
- Connect forms to validated server actions or API endpoints.
- Connect buttons to actual business operations.
- Add loading states.
- Add empty states.
- Add error states.
- Add success feedback.
- Handle authentication and authorization correctly.

Do not redesign existing screens unless a genuine functional limitation requires it.

Do not introduce duplicate components when existing components can be reused.

15. Implementation Strategy

Develop incrementally.

Phase 1 — Project Inspection & Database Foundation

- Inspect the existing repository.
- Review the current Next.js structure.
- Identify existing UI components and routes.
- Review installed dependencies.
- Configure Prisma and PostgreSQL.
- Design the initial Prisma schema.
- Create and validate migrations.
- Seed initial platform settings and administrator account.

Do not overwrite existing project files without understanding their purpose.

Phase 2 — Authentication & User Management

- Registration.
- Login and logout.
- Session handling.
- User profile.
- Admin authorization.
- Registration bonus.

Phase 3 — Applications Showcase

- Applications CRUD.
- Categories and platforms.
- Screenshots.
- Application releases.
- Public catalog.
- Application details.
- Download functionality.

Phase 4 — Services & Downloads

- Service catalog.
- Service configuration.
- Download catalog.
- User download access.
- Service usage records.

Phase 5 — Wallet & Payments

- Credit ledger.
- Credit packages.
- Payment methods.
- Receipt uploads.
- Payment review.
- Atomic credit deposits.
- Transaction history.

Phase 6 — Referral System

- Referral code generation.
- Referral registration tracking.
- Qualification logic.
- Reward processing.
- Referral dashboard.

Phase 7 — Admin Dashboard

- Administrative CRUD operations.
- Payment review.
- User management.
- Service and application management.
- Settings management.
- Audit logs.

Phase 8 — Integration & Testing

- Connect every existing UI screen.
- Replace mock data.
- Validate business workflows.
- Test authorization.
- Test wallet consistency.
- Test payment idempotency.
- Test file access.
- Test responsive behavior.
- Run production build.

16. Development Rules

1. TypeScript strict mode must remain enabled.
2. Use Prisma for database access.
3. Use PostgreSQL as the primary database.
4. Keep business logic out of React components.
5. Keep database operations inside appropriate repositories or data-access services.
6. Validate all external input on the server.
7. Use database transactions for financial operations.
8. Use immutable financial transaction records.
9. Avoid unnecessary abstractions and dependencies.
10. Do not implement microservices.
11. Do not add Redis or a queue system unless the actual workload requires it.
12. Keep modules independently understandable and maintainable.
13. Use migrations for all database schema changes.
14. Never expose private environment variables to the browser.
15. Do not mark unfinished features as functional.

17. Definition of Done

The initial platform is considered ready when:

- Users can register and log in.
- New users receive 100 credits exactly once.
- Applications are displayed from PostgreSQL.
- Application screenshots and releases are displayed correctly.
- Users can access authorized software downloads.
- Services are loaded dynamically from the database.
- Users can submit supported service requests.
- Users can purchase credit packages through manual payment.
- Administrators can review and approve payments.
- Approved payments deposit credits exactly once.
- Users can view wallet transactions.
- Referral tracking and reward processing work correctly.
- Administrators can manage the platform through the existing UI.
- Unauthorized users cannot access protected operations.
- All financial operations are atomic and consistent.
- The production build succeeds.

---

Final Development Principle

This is an existing UI-first project, not a new UI design task.

The primary responsibility is to transform the completed frontend into a fully functional application by implementing the database, backend services, business rules, authentication, authorization, and integrations while preserving the established UI/UX design.
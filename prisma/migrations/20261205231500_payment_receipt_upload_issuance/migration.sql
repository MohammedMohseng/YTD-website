CREATE TABLE "PaymentReceiptUpload" (
    "key" VARCHAR(512) NOT NULL,
    "userId" UUID NOT NULL,
    "contentType" VARCHAR(100) NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "consumedAt" TIMESTAMPTZ(3),
    "paymentId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentReceiptUpload_pkey" PRIMARY KEY ("key")
);

CREATE UNIQUE INDEX "PaymentReceiptUpload_paymentId_key" ON "PaymentReceiptUpload"("paymentId");
CREATE INDEX "PaymentReceiptUpload_userId_expiresAt_idx" ON "PaymentReceiptUpload"("userId", "expiresAt");
CREATE INDEX "PaymentReceiptUpload_expiresAt_idx" ON "PaymentReceiptUpload"("expiresAt");

ALTER TABLE "PaymentReceiptUpload"
    ADD CONSTRAINT "PaymentReceiptUpload_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PaymentReceiptUpload"
    ADD CONSTRAINT "PaymentReceiptUpload_paymentId_fkey"
    FOREIGN KEY ("paymentId") REFERENCES "Payment"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

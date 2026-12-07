import { prisma } from "@/src/lib/prisma";
import { AuthError } from "@/src/lib/auth";

export async function getWalletSummary(userId: string) {
  const [user, transactions, packages] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { creditBalance: true },
    }),
    prisma.walletTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        amount: true,
        type: true,
        description: true,
        createdAt: true,
      },
    }),
    prisma.creditPackage.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { credits: "asc" }],
      select: {
        id: true,
        name: true,
        description: true,
        credits: true,
        price: true,
        currency: true,
      },
    }),
  ]);
  if (!user) throw new AuthError(404, "Account not found.", "NOT_FOUND");

  return {
    creditBalance: user.creditBalance.toString(),
    transactions: transactions.map((transaction) => ({
      ...transaction,
      amount: transaction.amount.toString(),
    })),
    packages: packages.map((creditPackage) => ({
      ...creditPackage,
      credits: creditPackage.credits.toString(),
      price: creditPackage.price.toString(),
    })),
  };
}

import { PrismaClient, TransactionType } from "@prisma/client";

const prisma = new PrismaClient();

type TransferParams = {
    userId: string;
    assetId: string;
    amount: bigint;
    idempotencyKey: string;
    type: TransactionType;
    checkBalance?: boolean;
};

async function executeTransfer({
    userId,
    assetId,
    amount,
    idempotencyKey,
    type,
    checkBalance = false,
}: TransferParams) {
    return prisma.$transaction(async (tx) => {
        if (amount <= 0n) {
            throw new Error("Amount must be positive");
        }


        const existing = await tx.transaction.findUnique({
            where: { idempotencyKey },
        });

        if (existing) {
            return existing;
        }

        const userWallet = await tx.wallet.findUnique({
            where: {
                userId_assetId: {
                    userId,
                    assetId,
                },
            },
        });

        if (!userWallet) {
            throw new Error("User wallet not found");
        }

        const systemWallet = await tx.wallet.findFirst({
            where: {
                userId: null,
                assetId,
            },
        });

        if (!systemWallet) {
            throw new Error("System wallet not found");
        }

        if (checkBalance && userWallet.balance < amount) {
            throw new Error("Insufficient Fund");
        }

        const fromWallet =
            type === TransactionType.SPEND ? userWallet : systemWallet;

        const toWallet =
            type === TransactionType.SPEND ? systemWallet : userWallet;

        let transaction;
        try {
            transaction = await tx.transaction.create({
                data: {
                    type,
                    amount,
                    idempotencyKey,
                },
            });
        } catch (error: any) {
            if (error.code === "P2002") {
                return tx.transaction.findUnique({
                    where: { idempotencyKey },
                });
            }
            throw error;
        }

        await tx.ledgerEntry.createMany({
            data: [
                {
                    transactionId: transaction.id,
                    walletId: fromWallet.id,
                    amount: -amount,
                },
                {
                    transactionId: transaction.id,
                    walletId: toWallet.id,
                    amount: amount,
                },
            ],
        });

        const updates = [
            { id: fromWallet.id, decrement: amount },
            { id: toWallet.id, increment: amount },
        ].sort((a, b) => a.id.localeCompare(b.id));

        for (const update of updates) {
            if (update.decrement) {
                await tx.wallet.update({
                    where: { id: update.id },
                    data: { balance: { decrement: update.decrement } },
                });
            } else if (update.increment) {
                await tx.wallet.update({
                    where: { id: update.id },
                    data: { balance: { increment: update.increment } },
                });
            }
        }

        return transaction;
    });
}


export async function spend(params: {
    userId: string;
    assetId: string;
    amount: bigint;
    idempotencyKey: string;
}) {
    return executeTransfer({
        ...params,
        type: TransactionType.SPEND,
        checkBalance: true,
    });
}

export async function topUp(params: {
    userId: string;
    assetId: string;
    amount: bigint;
    idempotencyKey: string;
}) {
    return executeTransfer({
        ...params,
        type: TransactionType.TOPUP,
    });
}

export async function bonus(params: {
    userId: string;
    assetId: string;
    amount: bigint;
    idempotencyKey: string;
}) {
    return executeTransfer({
        ...params,
        type: TransactionType.BONUS,
    });
}

import { Router } from "express";
import { spend, topUp, bonus } from "../services/wallet.service";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const router = Router();

function parseAmount(value: any): bigint {
    if (!value) throw new Error("Amount is required");
    return BigInt(value);
}

function mapTransaction(tx: any) {
    return {
        id: tx.id,
        type: tx.type,
        amount: tx.amount.toString(),
        idempotencyKey: tx.idempotencyKey,
        createdAt: tx.createdAt,
    };
}

router.post("/spend", async (req, res) => {
    try {
        const { userId, assetId, amount, idempotencyKey } = req.body;

        const transaction = await spend({
            userId,
            assetId,
            amount: parseAmount(amount),
            idempotencyKey,
        });

        if (!transaction) {
            throw new Error("Transaction not found");
        }

        res.json({
            success: true,
            transaction: mapTransaction(transaction)
        });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message });
    }
});

router.post("/topup", async (req, res) => {
    try {
        const { userId, assetId, amount, idempotencyKey } = req.body;

        const transaction = await topUp({
            userId,
            assetId,
            amount: parseAmount(amount),
            idempotencyKey,
        });

        if (!transaction) {
            throw new Error("Transaction not found");
        }

        res.json({
            success: true, transaction: mapTransaction(transaction)
        });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message });
    }
});

router.post("/bonus", async (req, res) => {
    try {
        const { userId, assetId, amount, idempotencyKey } = req.body;

        const transaction = await bonus({
            userId,
            assetId,
            amount: parseAmount(amount),
            idempotencyKey,
        });

        if (!transaction) {
            throw new Error("Transaction not found");
        }

        res.json({
            success: true, transaction: mapTransaction(transaction)
        });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message });
    }
});

router.get("/balance", async (req, res) => {
    try {
        const { userId, assetId } = req.query as {
            userId: string;
            assetId: string;
        };

        const wallet = await prisma.wallet.findUnique({
            where: {
                userId_assetId: {
                    userId,
                    assetId,
                },
            },
        });

        if (!wallet) {
            return res.status(404).json({ message: "Wallet not found" });
        }

        res.json({
            userId,
            assetId,
            balance: wallet.balance.toString(),
        });
    } catch (error: any) {
        res.status(400).json({ message: error.message });
    }
});

export default router;

import { PrismaClient, TransactionType } from "@prisma/client";
import { topUp, spend, bonus } from "../src/services/wallet.service";
import { randomUUID } from "crypto";

const prisma = new PrismaClient();

describe("Wallet Service", () => {
    let assetId: string;
    let userId: string;

    beforeAll(async () => {
        // Create a test asset
        const asset = await prisma.asset.create({
            data: { name: `TestCoin-${randomUUID()}` },
        });
        assetId = asset.id;

        // Create a system wallet for this asset
        await prisma.wallet.create({
            data: {
                assetId: asset.id,
                balance: BigInt(10000000), // Huge balance for system
            },
        });
    });

    beforeEach(async () => {
        // Create a fresh user for each test
        const user = await prisma.user.create({
            data: { email: `testuser-${randomUUID()}@example.com` },
        });
        userId = user.id;

        // Create user wallet
        await prisma.wallet.create({
            data: {
                userId: user.id,
                assetId: assetId,
                balance: BigInt(0),
            },
        });
    });


    afterAll(async () => {
        // Cleanup skipped to avoid FK issues. Rely on test DB isolation or random names.
        await prisma.$disconnect();
    });

    test("should top up wallet successfully", async () => {
        const amount = BigInt(100);
        const idempotencyKey = randomUUID();

        const tx = await topUp({
            userId,
            assetId,
            amount,
            idempotencyKey,
        });

        expect(tx).not.toBeNull();
        if (!tx) return;

        expect(tx.amount).toBe(amount);
        expect(tx.type).toBe(TransactionType.TOPUP);

        const wallet = await prisma.wallet.findUnique({
            where: { userId_assetId: { userId, assetId } },
        });
        expect(wallet?.balance).toBe(amount);
    });

    test("should bonus wallet successfully", async () => {
        const amount = BigInt(50);
        const idempotencyKey = randomUUID();

        await bonus({
            userId,
            assetId,
            amount,
            idempotencyKey,
        });

        const wallet = await prisma.wallet.findUnique({
            where: { userId_assetId: { userId, assetId } },
        });
        expect(wallet?.balance).toBe(amount);
    });

    test("should spend wallet successfully", async () => {
        // First top up
        await topUp({
            userId,
            assetId,
            amount: BigInt(100),
            idempotencyKey: randomUUID(),
        });

        // Then spend
        const spendAmount = BigInt(40);
        await spend({
            userId,
            assetId,
            amount: spendAmount,
            idempotencyKey: randomUUID(),
        });

        const wallet = await prisma.wallet.findUnique({
            where: { userId_assetId: { userId, assetId } },
        });
        expect(wallet?.balance).toBe(BigInt(60));
    });

    test("should fail to spend insufficient funds", async () => {
        const spendAmount = BigInt(100);
        const idempotencyKey = randomUUID();

        await expect(
            spend({
                userId,
                assetId,
                amount: spendAmount,
                idempotencyKey,
            })
        ).rejects.toThrow("Insufficient Fund");
    });

    test("should handle concurrent spends correctly (Race Condition Check)", async () => {
        // Top up 100
        await topUp({
            userId,
            assetId,
            amount: BigInt(100),
            idempotencyKey: randomUUID(),
        });

        // Try to spend 80 twice concurrently. Total 160 > 100.
        // One should succeed, one should fail.
        // If race condition exists, both might succeed and leave balance at -60.

        const p1 = spend({
            userId,
            assetId,
            amount: BigInt(80),
            idempotencyKey: randomUUID(),
        });

        const p2 = spend({
            userId,
            assetId,
            amount: BigInt(80),
            idempotencyKey: randomUUID(),
        });

        const results = await Promise.allSettled([p1, p2]);

        const successCount = results.filter((r) => r.status === "fulfilled").length;
        const failCount = results.filter((r) => r.status === "rejected").length;

        expect(successCount).toBe(1);
        expect(failCount).toBe(1);

        const wallet = await prisma.wallet.findUnique({
            where: { userId_assetId: { userId, assetId } },
        });
        expect(wallet?.balance).toBe(BigInt(20)); // 100 - 80
    });

    test("should be idempotent", async () => {
        const amount = BigInt(100);
        const idempotencyKey = randomUUID();

        const tx1 = await topUp({
            userId,
            assetId,
            amount,
            idempotencyKey,
        });

        const tx2 = await topUp({
            userId,
            assetId,
            amount,
            idempotencyKey,
        });

        expect(tx1).not.toBeNull();
        expect(tx2).not.toBeNull();

        if (tx1 && tx2) {
            expect(tx1.id).toBe(tx2.id);
        }

        const wallet = await prisma.wallet.findUnique({
            where: { userId_assetId: { userId, assetId } },
        });
        // Balance should be added only once
        expect(wallet?.balance).toBe(amount);
    });
});

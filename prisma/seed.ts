import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    console.log("Seeding...");

    const USER_ID = "11111111-1111-1111-1111-111111111111";
    const ASSET_ID = "22222222-2222-2222-2222-222222222222";
    const USER_2_ID = "33333333 - 3333 - 3333 - 3333 - 333333333333"


    // Create Asset (idempotent)
    const asset = await prisma.asset.upsert({
        where: { id: ASSET_ID },
        update: {},
        create: {
            id: ASSET_ID,
            name: "CREDITS",
        },
    });

    // Create User (idempotent)
    const user = await prisma.user.upsert({
        where: { id: USER_ID },
        update: {},
        create: {
            id: USER_ID,
            email: "testuser@example.com",
        },
    });

    await prisma.user.upsert({
        where: { id: USER_2_ID },
        update: {},
        create: {
            id: USER_2_ID,
            email: "testuser2@example.com",
        },
    });

    // Create System Wallet (userId = null)
    const treasuryWallet = await prisma.wallet.findFirst({
        where: {
            userId: null,
            assetId: ASSET_ID,
        },
    });

    if (!treasuryWallet) {
        await prisma.wallet.create({
            data: {
                userId: null,
                assetId: ASSET_ID,
                balance: BigInt(1000000),
            },
        });
    }

    // Create User Wallet
    await prisma.wallet.upsert({
        where: {
            userId_assetId: {
                userId: USER_ID,
                assetId: ASSET_ID,
            },
        },
        update: {},
        create: {
            userId: USER_ID,
            assetId: ASSET_ID,
            balance: BigInt(100),
        },
    });

    await prisma.wallet.upsert({
        where: {
            userId_assetId: {
                userId: USER_2_ID,
                assetId: ASSET_ID,
            },
        },
        update: {},
        create: {
            userId: USER_2_ID,
            assetId: ASSET_ID,
            balance: BigInt(50),
        },
    });

    console.log("Seed complete.");
    console.log("======================================");
    console.log("Seeded User ID:", USER_ID);
    console.log("Seeded Asset ID:", ASSET_ID);
    console.log("======================================");
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

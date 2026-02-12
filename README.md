# Internal Wallet Service

A transactional wallet service built using Node.js, Express, Prisma, and PostgreSQL.

------------------------------------------------------------------------

## Overview

This service implements an internal wallet system that supports:

1.  Wallet Top-up (Purchase)
2.  Bonus / Incentive credits
3.  Spend / Purchase within the application

All operations are handled transactionally with full ACID guarantees.

------------------------------------------------------------------------

## Architecture

### Core Entities

-   User
-   Asset
-   Wallet (unique per user per asset)
-   Transaction
-   LedgerEntry

The system treasury wallet is represented by a wallet where:

    userId = null

------------------------------------------------------------------------

## Ledger-Based Design

This implementation follows a double-entry ledger model:

-   Every operation creates a Transaction
-   Two LedgerEntry records are inserted:
    -   One debit
    -   One credit
-   Wallet balances are updated inside the same database transaction

This ensures:

-   Full auditability
-   No hidden balance mutations
-   Clear traceability of fund movement

------------------------------------------------------------------------

## Concurrency Strategy

All wallet mutations are executed inside Prisma transactions:

    prisma.$transaction(...)

This guarantees:

-   Atomic operations
-   No partial writes
-   Protection against double-spend under concurrent requests

Balance validation for spend operations occurs inside the same transaction.

### Deadlock Consideration

### Deadlock Avoidance

We implement a **consistent locking order** strategy to prevent deadlocks.
Regardless of the transaction direction (Spend or Top-up), the application always acquires row-level locks on wallets in a deterministic order (lexicographically by Wallet ID).
This eliminates the possibility of circular dependencies (A waits for B, B waits for A) when concurrent transactions involve the same pair of wallets.

------------------------------------------------------------------------

## Idempotency Strategy

Each transaction requires an `idempotencyKey`.

-   Stored in the Transaction table
-   Enforced with a UNIQUE database constraint
-   If reused, the existing transaction is returned
-   No duplicate processing occurs

This protects against:

-   Network retries
-   Duplicate client submissions
-   Concurrent duplicate requests

------------------------------------------------------------------------

## Technology Choices

Node.js + Express\
Lightweight and simple API framework.

Prisma\
Type-safe ORM with strong transaction support and migrations.

PostgreSQL\
ACID-compliant relational database with row-level locking.

Docker\
Provides reproducible and automated environment setup.

------------------------------------------------------------------------

## Running the Application

### Using Docker (Recommended)

Run:

    docker-compose up --build

This will:

-   Start PostgreSQL
-   Apply database migrations
-   Run the seed script automatically
-   Start the API server on port 3000

No manual setup steps are required when using Docker.

API available at:

    http://localhost:3000

------------------------------------------------------------------------

## Seed Data

When running via Docker, the database is automatically migrated and seeded.

The following data is pre-seeded for testing:

User 1:
11111111-1111-1111-1111-111111111111
Initial Balance: 100

User 2:
33333333-3333-3333-3333-333333333333
Initial Balance: 50

Asset:
22222222-2222-2222-2222-222222222222

A system (treasury) wallet is also created to support top-up operations.
Top-up operations transfer funds from the system wallet to the user wallet.

Example request body:

{
  "userId": "11111111-1111-1111-1111-111111111111",
  "assetId": "22222222-2222-2222-2222-222222222222",
  "amount": 100,
  "idempotencyKey": "unique-key-123"
}



------------------------------------------------------------------------

### Running Locally (Without Docker)

1.  Install dependencies:

    npm install

2.  Configure environment variables:

    Copy `.env.example` to `.env`:

        cp .env.example .env

    Update `DATABASE_URL` in `.env` if your local PostgreSQL credentials differ.

3.  Run setup script (required before first use):

    sh setup.sh

This script:

-   Applies migrations
-   Inserts required seed data (2 users, asset, system wallet and initial balances)

3.  Start the server:

    npm run dev

------------------------------------------------------------------------

## API Endpoints

POST /wallet/topup\
POST /wallet/bonus\
POST /wallet/spend\
GET /wallet/balance?userId=<USER_ID>&assetId=<ASSET_ID>

Example
GET /wallet/balance?userId=11111111-1111-1111-1111-111111111111&assetId=22222222-2222-2222-2222-222222222222

All POST endpoints expect JSON body:
{
  userId,
  assetId,
  amount,
  idempotencyKey
}

------------------------------------------------------------------------

## Testing

Run:

    npm test

Test coverage includes:

-   Top-up
-   Bonus
-   Spend
-   Insufficient funds
-   Idempotency
-   Concurrent spend safety

------------------------------------------------------------------------

## Deliverables Covered

-   Source code
-   setup.sh for local migrations and seeding
-   Dockerfile and docker-compose configuration (auto migration + seed)
-   README with setup instructions
-   Transactional handling
-   Idempotency enforcement
-   Concurrency control
-   Ledger-based architecture

------------------------------------------------------------------------

## Summary

This implementation prioritizes transactional safety, financial auditability, concurrency correctness, and containerized deployment while fulfilling all assignment requirements.
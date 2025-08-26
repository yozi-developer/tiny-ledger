# Design

## Goal

- Provide a tiny ledger with:
    - Record money movements (deposits, withdrawals)
    - Get current balance
    - Get transaction history
- Keep it simple, in-memory, and easy to run locally.

## Domain model

- Account (single account for this assignment)
    - balance: integer (cents)
    - transactions: Transaction[]
- Transaction
    - id: UUID v7 (time-ordered)
    - type: "deposit" | "withdrawal"
    - amount: integer (cents), > 0
    - createdAt: ISO-8601 (server clock)
    - balanceAfter (derived at write time for convenience)

## Invariants

- Amount > 0 (no zero or negative values).
- Overdrafts are not allowed: `balance >= 0` after each operation.

# Data storage (in-memory)
- Single in-memory store:
    - balance: number
    - transactions: Transaction[]
- Timestamps:
    - Server-side clock.
    - ISO‑8601 format in responses.
- All data is lost on process restart.
- No locks/transactions; race conditions are possible under concurrent requests (out of scope).

## API design (HTTP, JSON)

- POST /transactions
    - Request:
        - type: "deposit" | "withdrawal"
        - amount: integer (cents), > 0
    - Behavior:
        - Requests in incorrect format returns 400.
        - For withdrawals, `if amount > current balance` => 422, no transaction created.
        - Otherwise update balance and append a new transaction.
    - Response: the created transaction, optionally with balanceAfter.
- GET /balance
    - Response: { balance: integer (cents), currency: "EUR" }
- GET /transactions
    - Returns transactions ordered by creation (ascending by default).
    - Optional query: limit (default small cap, e.g., 25), `after` or `before` (cursor using UUID v7).
    - If not provided, use the default limit.

## Error model

- 400 Bad Request — request format issues:
    - invalid JSON, wrong Content-Type
    - missing required fields
    - wrong field types
- 422 Unprocessable Content — validation/domain rule violations:
    - amount <= 0
    - overdraft (insufficient funds)

### Error responses (JSON):

- code: machine-readable string (e.g., "INVALID_AMOUNT")
- message: human-readable description in English

Example 422 (overdraft):

```json
{
  "code": "INSUFFICIENT_FUNDS",
  "message": "Withdrawal would overdraw the account."
}

```



## Ordering and pagination

- Cursor-based pagination via `after` or `before` (UUID v7)
- UUID v7 provides natural time ordering.

## Key decisions and rationale

- Integer amounts in cents to avoid floating-point errors.
- UUID v7 for time-ordered IDs and simple cursor pagination.
- In-memory store to avoid extra dependencies and keep the solution focused on modeling.
- Single account scope to keep the API minimal and aligned with the assignment.

## Extensibility (future work)

- Multiple accounts (accountId path param and per-account stores).
- Idempotency keys for POST /transactions.
- Persistence (e.g., a database) and optimistic locking for concurrency.
- Multi-currency.
- Query filters (date range, type) and richer pagination.
# Tiny Ledger 🏦

A simple in-memory ledger API that allows you to record money movements, view balances, and retrieve transaction history.

## Features

- Record deposits and withdrawals
- View current account balance
- Get transaction history with pagination
- RESTful JSON API
- In-memory storage (no database required)

## Prerequisites

- Node.js >= 22.13.0
- npm

## Installation and Setup

1. Clone the repository:
    ```bash
    git clone git@github.com:yozi-developer/tiny-ledger.git
    cd tiny-ledger
    ```
2. Install dependencies:
    ```bash
    npm install
    ```
3. Start the development server:
    ```bash
    npm run dev
    ```

The server will start on `http://localhost:3000` by default.

## API Endpoints

### Get Account Balance

Get the current account balance.

```bash
curl -X GET http://localhost:3000/v1/balance
```

**Response:**
```json
{
  "balance": 1000,
  "currency": "EUR"
}
```

### Create Transaction (Deposit)

Record a deposit to the account.

```bash
curl -X POST http://localhost:3000/v1/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "type": "deposit",
    "amount": 1000
  }'
```

**Response:**
```json
{
  "id": "0198ed01-a588-710c-9b8f-b00ecd2de1a9",
  "type": "deposit",
  "amount": 1000,
  "balanceAfter": 1000,
  "createdAt": "2025-08-27T19:29:24.872Z"
}
```

### Create Transaction (Withdrawal)

Record a withdrawal from the account.

``` bash
curl -X POST http://localhost:3000/v1/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "type": "withdrawal",
    "amount": 250
  }'
```

**Response:**
```json
{
  "id": "01932e4c-8b2a-7890-b123-456789abcdff",
  "type": "withdrawal",
  "amount": 250,
  "balanceAfter": 750,
  "createdAt": "2025-01-15T10:35:22.456Z"
}
```

**Error Response (Insufficient Funds):**
``` json
{
  "code": "INSUFFICIENT_FUNDS",
  "message": "Insufficient funds"
}
```
### Get Transaction History

Retrieve transaction history with optional pagination.
``` bash
# Get first 10 transactions
curl -X GET "http://localhost:3000/v1/transactions?first=10"

# Get next 10 transactions after a specific cursor
curl -X GET "http://localhost:3000/v1/transactions?first=10&after=0198ed01-a588-710c-9b8f-b00ecd2de1a9"

# Get last 5 transactions
curl -X GET "http://localhost:3000/v1/transactions?last=5"
```
**Response:**
``` json
{
  "pageInfo": {
    "hasNextPage": false,
    "hasPreviousPage": false
  },
  "edges": [
    {
      "node": {
        "id": "0198ed01-a588-710c-9b8f-b00ecd2de1a9",
        "type": "deposit",
        "amount": 1000,
        "balanceAfter": 1000,
        "createdAt": "2025-08-27T19:29:24.872Z"
      },
      "cursor": "0198ed01-a588-710c-9b8f-b00ecd2de1a9"
    }
  ]
}
```
## API Reference
### Data Types
- **Amount**: Integer representing cents (e.g., 1000 = €10.00)
- **Transaction Types**: or `"deposit"``"withdrawal"`
- **Currency**: Always `"EUR"`

### Pagination Parameters
- `first`: Number of items to return from the beginning (1-100)
- `last`: Number of items to return from the end (1-100)
- `after`: Cursor to paginate forward
- `before`: Cursor to paginate backward

### Error Codes
- `400 Bad Request`: Invalid request format or parameters
- `422 Unprocessable Content`: Business rule violations (e.g., insufficient funds)

## Development
### Run Tests
``` bash
npm test
```
### Build for Production
``` bash
npm run build:ts
npm start
```
### Development Mode
``` bash
npm run dev
```
## Important Notes
- All amounts are stored and returned as integers in cents to avoid floating-point precision issues
- The ledger uses in-memory storage - all data is lost when the server restarts
- No overdrafts are allowed - withdrawals that would result in negative balance are rejected
- Transactions are ordered by creation time using UUID v7 for natural time-based sorting
- Single account system (no multi-user support)

## Architecture and Design Decisions
For detailed information about the system design, architecture decisions, and future extensibility considerations, see the [docs/](./docs/) directory:
- [Design Document](./docs/DESIGN.md) - Complete system design and architectural decisions

## Project Structure
``` 
tiny-ledger/
├── src/
│   ├── routes/v1/          # API route handlers
│   ├── services/           # Business logic
│   ├── plugins/           # Fastify plugins
│   └── types.ts           # TypeScript type definitions
├── test/                  # Test files
├── docs/                  # Design documentation
└── package.json
```

## Technology Stack
- **Framework**: Fastify
- **Language**: TypeScript
- **Runtime**: Node.js 22.13.0
- **Testing**: Node.js built-in test runner
- **Package Manager**: npm

import {describe, test} from "node:test";
import {build} from "../helper";
import * as assert from "node:assert";
import type {LedgerService, LedgerTransaction, TransactionEdge} from "../../src/services/LedgerService";
import type {Response} from "light-my-request";

describe("v1-api", () => {
    describe("GET /balance", () => {
        test("returns correct format", async (t) => {
            const app = await build(t);

            const res = await app.inject({method: "GET", url: "/v1/balance"})
            assert.equal(res.statusCode, 200);

            const body = res.json() as { balance: number, currency: string }
            assert.equal(typeof body.balance, "number");
            assert.equal(typeof body.currency, "string");
            assert.ok(Number.isInteger(body.balance));
        });

        test("returns current balance", async (t) => {
            const app = await build(t);
            const ledgerService: LedgerService = app.ledger;

            ledgerService.getBalance = () => Promise.resolve({
                balance: 42,
                currency: "USD"
            });

            const res = await app.inject({method: "GET", url: "/v1/balance"})
            assert.equal(res.statusCode, 200);
            const body = res.json() as { balance: number, currency: string }
            assert.equal(body.balance, 42);
            assert.equal(body.currency, "USD");
        });
    });

    describe("POST /transactions", () => {
        test("validates amount > 0", async (t) => {
            const app = await build(t);

            const amounts = [-100, 0];

            for (const amount of amounts) {
                const res = await app.inject({
                    method: "POST",
                    url: "/v1/transactions",
                    payload: {amount, type: "deposit"}
                });
                assert.equal(res.statusCode, 400);

                const body = res.json();

                assert.partialDeepStrictEqual(body, {
                    code: 'FST_ERR_VALIDATION',
                    message: 'body/amount must be >= 1',
                });
            }
        });

        test("validates amount is an integer", async (t) => {
            const app = await build(t);


            const res = await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 1.5, type: "deposit"}
            });
            assert.equal(res.statusCode, 400);

            const body = res.json();

            assert.partialDeepStrictEqual(body, {
                code: 'FST_ERR_VALIDATION',
                message: 'body/amount must be integer',
            });
        });

        test("validates type is deposit or withdrawal", async (t) => {
            const app = await build(t);

            const testCases = [
                {
                    type: "deposit",
                    check: async (res: Response) => {
                        assert.equal(res.statusCode, 201);
                    }
                },
                {
                    type: "withdrawal",
                    check: async (res: Response) => {
                        assert.equal(res.statusCode, 201);
                    }
                },
                {
                    type: "unknown",
                    check: async (res: Response) => {
                        assert.equal(res.statusCode, 400);

                        const body = res.json();

                        assert.partialDeepStrictEqual(body, {
                            code: 'FST_ERR_VALIDATION',
                            message: 'body/type must be equal to one of the allowed values',
                        });
                    }
                }
            ];

            for (const testCase of testCases) {
                const res = await app.inject({
                    method: "POST",
                    url: "/v1/transactions",
                    payload: {amount: 100, type: testCase.type}
                });

                await testCase.check(res);
            }
        });

        test("returns transaction on successful deposit", async (t) => {
            const app = await build(t);

            const ledgerService: LedgerService = app.ledger;

            const mockTransaction: LedgerTransaction = {
                id: "n1",
                amount: 100,
                type: "deposit",
                balanceAfter: 100,
                createdAt: new Date(),
            };

            ledgerService.deposit = () => Promise.resolve(mockTransaction);

            const res = await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 100, type: "deposit"}
            });

            assert.equal(res.statusCode, 201);

            assert.deepEqual(res.json(), {
                id: mockTransaction.id,
                amount: mockTransaction.amount,
                type: mockTransaction.type,
                balanceAfter: mockTransaction.balanceAfter,
                createdAt: mockTransaction.createdAt.toISOString(),
            });
        });

        test("returns transaction on successful withdrawal", async (t) => {
            const app = await build(t);

            const ledgerService: LedgerService = app.ledger;

            const mockTransaction: LedgerTransaction = {
                id: "n1",
                amount: 100,
                type: "withdrawal",
                balanceAfter: 100,
                createdAt: new Date(),
            };

            ledgerService.withdraw = () => Promise.resolve(mockTransaction);

            const res = await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 100, type: "withdrawal"}
            });

            assert.equal(res.statusCode, 201);

            assert.deepEqual(res.json(), {
                id: mockTransaction.id,
                amount: mockTransaction.amount,
                type: mockTransaction.type,
                balanceAfter: mockTransaction.balanceAfter,
                createdAt: mockTransaction.createdAt.toISOString(),
            });
        });

        test("returns 422 on insufficient funds", async (t) => {
            const app = await build(t);

            const res = await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 100, type: "withdrawal"}
            });

            assert.equal(res.statusCode, 422);

            const body = res.json();

            assert.deepEqual(body, {
                code: 'INSUFFICIENT_FUNDS',
                message: 'Insufficient funds',
            })
        });
    });


    describe("GET /transactions", () => {
        test("validates first/last parameter constraints", async (t) => {
            const app = await build(t);

            const testCases = [
                {query: "first=0", message: "querystring/first must be >= 1"},
                {query: "first=101", message: "querystring/first must be <= 100"},
                {query: "last=0", message: "querystring/last must be >= 1"},
                {query: "last=101", message: "querystring/last must be <= 100"},
            ];

            for (const testCase of testCases) {
                const res = await app.inject({
                    method: "GET",
                    url: `/v1/transactions?${testCase.query}`
                });

                assert.equal(res.statusCode, 400);
                const body = res.json();
                assert.equal(body.message, testCase.message);
            }
        });

        test("validates first and last are mutually exclusive", async (t) => {
            const app = await build(t);

            const res = await app.inject({
                method: "GET",
                url: "/v1/transactions?first=10&last=10"
            });

            assert.equal(res.statusCode, 400);
            const body = res.json();

            assert.partialDeepStrictEqual(body, {
                code: 'INVALID_PAGINATION',
                message: 'Can\'t specify both first and last',
            });
        });

        test("validates after and before are mutually exclusive", async (t) => {
            const app = await build(t);

            const res = await app.inject({
                method: "GET",
                url: "/v1/transactions?first=10&after=id1&before=id2"
            });

            assert.equal(res.statusCode, 400);
            const body = res.json();

            assert.partialDeepStrictEqual(body, {
                code: 'INVALID_PAGINATION',
                message: 'Can\'t specify both after and before',
            });
        });

        test("validates cursor dependencies", async (t) => {
            const app = await build(t);

            const testCases = [
                {query: "after=id1", message: "Can't specify after without first"},
                {query: "before=id1", message: "Can't specify before without last"},
            ];

            for (const testCase of testCases) {
                const res = await app.inject({
                    method: "GET",
                    url: `/v1/transactions?${testCase.query}`
                });

                assert.equal(res.statusCode, 400);
                const body = res.json();

                assert.deepEqual(body, {
                    code: 'INVALID_PAGINATION',
                    message: testCase.message,
                });
            }
        });

        test("uses default limit if not provided", async (t) => {
            const app = await build(t);
            const ledgerService: LedgerService = app.ledger;

            ledgerService.getTransactions = (query) => {
                assert.equal(query.limit, 25);

                return Promise.resolve({
                    pageInfo: {
                        hasNextPage: false,
                        hasPreviousPage: false,
                    },
                    edges: []
                });
            };

            const res = await app.inject({
                method: "GET",
                url: "/v1/transactions"
            });

            assert.equal(res.statusCode, 200);
        });

        test("returns transactions data correctly", async (t) => {
            const app = await build(t);
            const ledgerService: LedgerService = app.ledger;
            const mockTransaction: TransactionEdge = {
                node: {
                    id: "t1",
                    amount: 100,
                    type: "deposit",
                    balanceAfter: 100,
                    createdAt: new Date(),
                },
                cursor: "cursor1"
            };

            ledgerService.getTransactions = () => Promise.resolve({
                pageInfo: {
                    hasNextPage: true,
                    hasPreviousPage: false,
                },
                edges: [mockTransaction]
            });

            const res = await app.inject({
                method: "GET",
                url: "/v1/transactions"
            });

            const body = res.json();
            assert.equal(res.statusCode, 200);
            assert.deepEqual(body, {
                pageInfo: {
                    hasNextPage: true,
                    hasPreviousPage: false,
                },
                edges: [{
                    node: {
                        id: mockTransaction.node.id,
                        amount: mockTransaction.node.amount,
                        type: mockTransaction.node.type,
                        balanceAfter: mockTransaction.node.balanceAfter,
                        createdAt: mockTransaction.node.createdAt.toISOString(),
                    },
                    cursor: mockTransaction.cursor
                }]
            });
        });

        test("returns first few elements", async (t) => {
            const app = await build(t);

            await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 100, type: "deposit"}
            });
            await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 101, type: "deposit"}
            });
            await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 2, type: "withdrawal"}
            });
            await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 3, type: "withdrawal"}
            });


            const res = await app.inject({
                method: "GET",
                url: "/v1/transactions?first=2"
            });

            const body = res.json();
            assert.equal(res.statusCode, 200);
            assert.deepEqual(body.pageInfo, {
                hasNextPage: true,
                hasPreviousPage: false,
            });

            assert.deepEqual(body.edges.map((edge: {node: {amount: number}}) => edge.node.amount), [100, 101]);
        });


        test("returns last few elements", async (t) => {
            const app = await build(t);

            await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 100, type: "deposit"}
            });
            await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 101, type: "deposit"}
            });
            await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 2, type: "withdrawal"}
            });
            await app.inject({
                method: "POST",
                url: "/v1/transactions",
                payload: {amount: 3, type: "withdrawal"}
            });


            const res = await app.inject({
                method: "GET",
                url: "/v1/transactions?last=2"
            });

            const body = res.json();
            assert.equal(res.statusCode, 200);


            assert.deepEqual(body.pageInfo, {
                hasNextPage: false,
                hasPreviousPage: true,
            });

            assert.deepEqual(body.edges.map((edge: {node: {amount: number}}) => edge.node.amount), [3, 2]);
        });

    });
})
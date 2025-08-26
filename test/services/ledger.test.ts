import {describe, test} from 'node:test';
import * as assert from 'node:assert';

import {LedgerService} from '../../src/services/LedgerService';
import {InsufficientFundsError, InvalidPaginationError} from "../../src/errors";

describe("LedgerService", () => {
    test("initial balance is 0", async () => {
        const svc = new LedgerService();
        const balanceResult = await svc.getBalance();
        assert.equal(balanceResult.balance, 0);
    });

    describe("deposit", () => {
        test("increments balance and returns transaction", async () => {
            const svc = new LedgerService();
            const transaction1 = await svc.deposit({amount: 123});

            assert.equal(transaction1.type, "deposit");
            assert.equal(transaction1.amount, 123);
            assert.equal(transaction1.balanceAfter, 123);

            const balanceResult = await svc.getBalance();
            assert.equal(balanceResult.balance, 123);

            const transaction2 = await svc.deposit({amount: 5});
            const balanceResult2 = await svc.getBalance();
            assert.equal(transaction2.balanceAfter, 128);
            assert.equal(balanceResult2.balance, 128);
        });

        test("fails if amount is negative or 0", async () => {
            const svc = new LedgerService();
            await assert.rejects(() => svc.deposit({amount: -1}), Error);
            await assert.rejects(() => svc.deposit({amount: 0}), Error);
        });

        test("fails if amount is not an integer", async () => {
            const svc = new LedgerService();
            await assert.rejects(() => svc.deposit({amount: 1.5}), Error);
        });

        test("fails if amount is too high", async () => {
            const svc = new LedgerService();
            await assert.rejects(() => svc.deposit({amount: Number.MAX_SAFE_INTEGER + 1}), Error);
        });

        test("fails if balance becomes too high", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: Number.MAX_SAFE_INTEGER - 100});
            await assert.rejects(() => svc.deposit({amount: 200}), Error);
        });
    });

    describe("withdraw", () => {
        test("decreases balance on success", async () => {
            const svc = new LedgerService();

            await svc.deposit({amount: 200});
            const transaction = await svc.withdraw({amount: 50});

            assert.equal(transaction.type, "withdrawal");
            assert.equal(transaction.amount, 50);
            assert.equal(transaction.balanceAfter, 150);

            const balanceResult = await svc.getBalance();
            assert.equal(balanceResult.balance, 150);
        });

        test("fails if balance is insufficient", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: 200});

            await assert.rejects(() => svc.withdraw({amount: 300}), InsufficientFundsError);
        });

        test("can withdraw to 0", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: 200});
            const transaction = await svc.withdraw({amount: 200});

            assert.equal(transaction.type, "withdrawal");
            assert.equal(transaction.amount, 200);
            assert.equal(transaction.balanceAfter, 0);
        });

        test("fails if amount is negative or 0", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: 200});
            await assert.rejects(() => svc.withdraw({amount: -1}), Error);
            await assert.rejects(() => svc.withdraw({amount: 0}), Error);
        });

        test("fails if amount is not an integer", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: 200});
            await assert.rejects(() => svc.withdraw({amount: 1.5}), Error);
        });
    });


    describe("getTransactions", () => {
        test("returns empty list if no transactions", async () => {
            const svc = new LedgerService();
            const transactions = await svc.getTransactions({limit: 10});
            assert.equal(transactions.edges, 0);
            assert.equal(transactions.pageInfo.hasNextPage, false);
            assert.equal(transactions.pageInfo.hasPreviousPage, false);
        });

        test("returns the first page without cursors", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: 100});
            await svc.deposit({amount: 200});
            await svc.deposit({amount: 300});
            const transactions = await svc.getTransactions({limit: 2});
            assert.equal(transactions.edges.length, 2);
            assert.deepEqual(transactions.edges.map(e => e.node.amount), [100, 200]);
            assert.equal(transactions.pageInfo.hasPreviousPage, false);
            assert.equal(transactions.pageInfo.hasNextPage, true);
        });


        test("return the first page if 'after' is null", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: 100});
            await svc.deposit({amount: 200});
            await svc.deposit({amount: 300});
            const transactions = await svc.getTransactions({limit: 2, after: null});
            assert.equal(transactions.edges.length, 2);
            assert.deepEqual(transactions.edges.map(e => e.node.amount), [100, 200]);
            assert.equal(transactions.pageInfo.hasPreviousPage, false);
            assert.equal(transactions.pageInfo.hasNextPage, true);
        })

        test("returns next page if 'after' cursor provided", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: 100});
            await svc.deposit({amount: 200});
            await svc.deposit({amount: 300});
            await svc.deposit({amount: 400});
            await svc.deposit({amount: 500});

            const firstPage = await svc.getTransactions({limit: 2});

            const transactions = await svc.getTransactions({limit: 2, after: firstPage.edges[1].cursor});
            assert.equal(transactions.edges.length, 2);
            assert.deepEqual(transactions.edges.map(e => e.node.amount), [300, 400]);
            assert.equal(transactions.pageInfo.hasPreviousPage, true);
            assert.equal(transactions.pageInfo.hasNextPage, true);
        });

        test("returns rest of items if 'after' is close to the end", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: 100});
            await svc.deposit({amount: 200});
            await svc.deposit({amount: 300});
            await svc.deposit({amount: 400});
            await svc.deposit({amount: 500});

            const firstPage = await svc.getTransactions({limit: 4});
            const transactions = await svc.getTransactions({limit: 2, after: firstPage.edges[3].cursor});

            assert.equal(transactions.edges.length, 1);
            assert.deepEqual(transactions.edges.map(e => e.node.amount), [500]);
            assert.equal(transactions.pageInfo.hasPreviousPage, true);
            assert.equal(transactions.pageInfo.hasNextPage, false);
        });

        test("returns the last page if 'before' is null", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: 100});
            await svc.deposit({amount: 200});
            await svc.deposit({amount: 300});
            await svc.deposit({amount: 400});
            await svc.deposit({amount: 500});

            const transactions = await svc.getTransactions({limit: 2, before: null});
            assert.equal(transactions.edges.length, 2);
            assert.deepEqual(transactions.edges.map(e => e.node.amount), [500, 400]);
            assert.equal(transactions.pageInfo.hasPreviousPage, true);
            assert.equal(transactions.pageInfo.hasNextPage, false);
        });

        test("returns items in backward order if 'before' provided", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: 100});
            await svc.deposit({amount: 200});
            await svc.deposit({amount: 300});
            await svc.deposit({amount: 400});
            await svc.deposit({amount: 500});

            const lastPage = await svc.getTransactions({limit: 2, before: null});
            const transactions = await svc.getTransactions({limit: 2, before: lastPage.edges[1].cursor});

            assert.equal(transactions.edges.length, 2);
            assert.deepEqual(transactions.edges.map(e => e.node.amount), [300, 200]);
            assert.equal(transactions.pageInfo.hasPreviousPage, true);
            assert.equal(transactions.pageInfo.hasNextPage, true);
        });

        test("throws exceptiom if both 'after' and 'before' provided", async () => {
            const svc = new LedgerService();
            await svc.deposit({amount: 100});
            await svc.deposit({amount: 200});

            assert.rejects(() => svc.getTransactions({limit: 2, after: null, before: null}), InvalidPaginationError);
        })
    });
});


import type {Node, PageInfo} from "../types";
import {v7} from "uuid";
import {InsufficientFundsError, InvalidPaginationError} from "../errors";
import {cursorFilter} from "../utils/collections";

export type LedgerTransactionType = "deposit" | "withdrawal";

export interface LedgerTransaction extends Node {
    id: string;
    type: LedgerTransactionType;
    createdAt: Date;
    balanceAfter: number;
    amount: number;
}

export interface GetBalanceResult {
    currency: string;
    balance: number;
}

export interface GetTransactionsQueryType {
    limit: number;
    after?: string | null;
    before?: string | null;
}

export interface TransactionEdge {
    cursor: string;
    node: LedgerTransaction;
}

export interface GetTransactionsResult {
    edges: TransactionEdge[];
    pageInfo: PageInfo;
}

export interface DepositPayload {
    amount: number;
}

export interface WithdrawPayload {
    amount: number;
}

export class LedgerService {
    protected readonly currency: string = "EUR";
    protected balance: number = 0;
    protected transactions: LedgerTransaction[] = [];

    public async getBalance(): Promise<GetBalanceResult> {
        return {
            balance: this.balance,
            currency: this.currency,
        }
    }

    public async getTransactions(
        query: GetTransactionsQueryType,
    ): Promise<GetTransactionsResult> {
        const {limit, after, before} = query;
        if(after !== undefined && before !== undefined) {
            throw new InvalidPaginationError("Can't specify both after and before");
        }

        const filteredResult = cursorFilter(this.transactions, {
            limit,
            after,
            before
        });

        return {
            edges: filteredResult.edges,
            pageInfo: filteredResult.pageInfo
        }
    }

    public async deposit(payload: DepositPayload): Promise<LedgerTransaction> {
        if (payload.amount <= 0) {
            throw new Error("Amount must be positive");
        }
        
        if(payload.amount % 1 !== 0) {
            throw new Error("Amount must be an integer");
        }

        const MAX_SAFE_BALANCE = Number.MAX_SAFE_INTEGER;

        if (payload.amount > MAX_SAFE_BALANCE) {
            throw new Error("Amount exceeds maximum safe value");
        }

        if (this.balance > MAX_SAFE_BALANCE - payload.amount) {
            throw new Error("Operation would cause balance overflow");
        }

        const balanceAfter = this.balance + payload.amount;
        const transaction: LedgerTransaction = {
            id: v7(),
            type: "deposit",
            createdAt: new Date(),
            balanceAfter,
            amount: payload.amount
        };

        this.balance = balanceAfter;
        this.transactions.push(transaction);

        return transaction;
    }

    public async withdraw(payload: WithdrawPayload): Promise<LedgerTransaction> {
        if (payload.amount <= 0) {
            throw new Error("Amount must be positive");
        }

        if(payload.amount % 1 !== 0) {
            throw new Error("Amount must be an integer");
        }

        const balanceAfter = this.balance - payload.amount;

        if (balanceAfter < 0) {
            throw new InsufficientFundsError("Insufficient funds");
        }

        const transaction: LedgerTransaction = {
            id: v7(),
            type: "withdrawal",
            createdAt: new Date(),
            balanceAfter,
            amount: payload.amount
        };

        this.balance = balanceAfter;
        this.transactions.push(transaction);

        return transaction;
    }
}
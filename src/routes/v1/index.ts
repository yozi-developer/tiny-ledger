import type {FastifyPluginAsync} from "fastify";
import {FromSchema} from "json-schema-to-ts"
import type {GetTransactionsQueryType, LedgerTransaction} from "../../services/LedgerService";
import {InvalidPaginationError} from "../../errors";

const ledgerRoutes: FastifyPluginAsync = async (fastify, opts): Promise<void> => {
    fastify.get(
        "/balance",
        {
            schema: {
                response: {
                    200: {
                        type: "object",
                        properties: {
                            balance: {type: "integer"},
                            currency: {type: "string"}
                        },
                        required: ["balance", "currency"],
                        additionalProperties: false
                    }
                }
            }
        },
        async function (request, reply) {
            const balance = await this.ledger.getBalance();
            return balance;
        }
    );

    const newTransactionBodySchema = {
        type: "object",
        properties: {
            amount: {type: "integer", minimum: 1},
            type: {type: "string", enum: ["deposit", "withdrawal"]}
        },
        required: ["amount"],
        additionalProperties: false
    } as const;

    type NewTransactionBody = FromSchema<typeof newTransactionBodySchema>

    const transactionResponseSchema = {
        201: {
            type: "object",
            properties: {
                id: {type: "string"},
                type: {type: "string", enum: ["deposit", "withdrawal"]},
                createdAt: {type: "string", format: "date-time"},
                amount: {type: "integer"},
                balanceAfter: {type: "integer"}
            },
            required: ["id", "type", "createdAt", "amount", "balanceAfter"],
            additionalProperties: false
        }
    } as const;

    fastify.post<{ Body: NewTransactionBody }>(
        "/transactions",
        {
            schema: {
                body: newTransactionBodySchema,
                response: transactionResponseSchema
            }
        },
        async function (request, reply) {
            const {amount, type} = request.body;

            let transaction: LedgerTransaction;
            if (type === "deposit") {
                transaction = await this.ledger.deposit({amount});
            } else {
                transaction = await this.ledger.withdraw({amount});
            }
            return reply.code(201).send(transaction);
        }
    );


    const transactionsQuerySchema = {
        type: "object",
        properties: {
            first: {type: "integer", minimum: 1, maximum: 100},
            after: {type: "string"},
            last: {type: "integer", minimum: 1, maximum: 100},
            before: {type: "string"},
        },
        additionalProperties: false,
    } as const;

    type TransactionsQuery = FromSchema<typeof transactionsQuerySchema>

    fastify.get<{ Querystring: TransactionsQuery }>(
        "/transactions",
        {
            schema: {
                querystring: transactionsQuerySchema,
            },
            preHandler: async (request) => {
                if (request.query.first !== undefined && request.query.last !== undefined) {
                    throw new InvalidPaginationError("Can't specify both first and last");
                }

                if(request.query.after !== undefined && request.query.before !== undefined) {
                    throw new InvalidPaginationError("Can't specify both after and before");
                }


                if(request.query.after !== undefined && request.query.first === undefined) {
                    throw new InvalidPaginationError("Can't specify after without first");
                }

                if(request.query.before !== undefined && request.query.last === undefined) {
                    throw new InvalidPaginationError("Can't specify before without last");
                }
            }
        },
        async function (request, reply) {
            const {first, last, after, before} = request.query;

            const query: GetTransactionsQueryType = {
                limit: first ?? last ?? 25,
                after,
                before,
            }
            if (last && !before) {
                query.before = null;
            }

            const transactions = await this.ledger.getTransactions(query);
            return transactions;
        }
    )
}

export default ledgerRoutes;

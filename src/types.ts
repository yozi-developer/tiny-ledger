import {LedgerService} from "./services/LedgerService";

export interface Node {
    id: string;
}

export interface Edge<T extends Node> {
    cursor: string;
    node: T;
}

export interface PageInfo {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}

export interface Connection<T extends Node> {
    edges: Edge<T>[];
    pageInfo: PageInfo;
}


declare module 'fastify' {
    interface FastifyInstance {
        ledger: LedgerService;
    }
}

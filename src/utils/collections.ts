import type {Edge, Node, PageInfo} from "../types";

export interface CursorFilterOptions {
    limit: number;
    after?: string | null;
    before?: string | null;
}

export interface CursorFilterResult<T extends Node> {
    edges: Edge<T>[];
    pageInfo: PageInfo;
}

/**
 * The helper implements cursor-based pagination for in-memory collections, inspired by the
 * GraphQL Cursor Connections Specification.
 *
 * This function supports both forward pagination (using `first` and `after` parameters)
 * and backward pagination (using `last` and `before` parameters), with behavior
 * similar to GraphQL connections but simplified for this specific use case.
 *
 * **Forward Pagination:**
 * - `after: null` - Returns items from the beginning
 * - `after: "id"` - Returns items after the specified cursor ID
 *
 * **Backward Pagination:**
 * - `before: null` - Returns items from the end (in reverse order)
 * - `before: "id"` - Returns items before the specified cursor ID (in reverse order)
 *
 */
export function cursorFilter<T extends Node>(items: readonly T[], options: CursorFilterOptions): CursorFilterResult<T> {
    let slice: T[];

    let hasNextPage: boolean;
    let hasPreviousPage: boolean;

    if (options.after !== undefined) {
        let start: number;

        if (options.after === null) {
            start = 0;
        } else {
            const idx = items.findIndex(item => item.id === options.after);
            if (idx === -1) throw new Error(
                `After cursor ${options.after} not found in items`
            )
            start = idx + 1;
        }

        slice = items.slice(start, start + options.limit);
        hasNextPage = start + options.limit < items.length;
        hasPreviousPage = start > 0;
    } else if (options.before !== undefined) {
        let end: number;

        if (options.before === null) {
            end = items.length;
        } else {
            const idx = items.findIndex(item => item.id === options.before);
            if (idx === -1) throw new Error(
                `Before cursor ${options.before} not found in items`
            )
            end = idx;
        }

        slice = items
            .slice(Math.max(0, end - options.limit), end)
            .reverse();
        hasPreviousPage = Math.max(0, end - options.limit) > 0;
        hasNextPage = end < items.length;
    } else {
        slice = items.slice(0, options.limit);
        hasNextPage = items.length > options.limit;
        hasPreviousPage = false;
    }

    return {
        edges: slice.map(item => ({
            cursor: item.id,
            node: item
        })),
        pageInfo: {
            hasNextPage,
            hasPreviousPage,
        }
    }
}

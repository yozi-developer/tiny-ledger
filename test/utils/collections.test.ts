import { test, describe } from "node:test";
import * as assert from "node:assert";

import { cursorFilter } from "../../src/utils/collections";

type Item = { id: string; label: string };

function makeItems(count: number): Item[] {
    return Array.from({ length: count }, (_, i) => ({
        id: `n${i + 1}`,
        label: `Item ${i + 1}`,
    }));
}

describe("cursorFilter", () => {
    test("returns the first page if cursor is not provided", () => {
        const items = makeItems(5);

        const result = cursorFilter(items, { limit: 2 });

        assert.equal(result.edges.length, 2);
        assert.deepEqual(result.edges.map(e => e.node.id), ["n1", "n2"]);
        assert.equal(result.edges[0].cursor, "n1");
        assert.equal(result.edges[1].cursor, "n2");

        assert.equal(result.pageInfo.hasPreviousPage, false);
        assert.equal(result.pageInfo.hasNextPage, true);
    });

    test("returns the first page if 'after' is null", () => {
        const items = makeItems(5);

        const result = cursorFilter(items, { limit: 2, after: null });

        assert.equal(result.edges.length, 2);
        assert.deepEqual(result.edges.map(e => e.node.id), ["n1", "n2"]);
        assert.equal(result.edges[0].cursor, "n1");
        assert.equal(result.edges[1].cursor, "n2");

        assert.equal(result.pageInfo.hasPreviousPage, false);
        assert.equal(result.pageInfo.hasNextPage, true);
    });

    test("returns next page if 'after' cursor provided", () => {
        const items = makeItems(5);

        const result = cursorFilter(items, { limit: 2, after: "n2" });

        assert.equal(result.edges.length, 2);
        assert.deepEqual(result.edges.map(e => e.node.id), ["n3", "n4"]);
        assert.equal(result.pageInfo.hasPreviousPage, true);
        assert.equal(result.pageInfo.hasNextPage, true);
    });

    test("returns rest of items if 'after' is close to the end", () => {
        const items = makeItems(5);

        const result = cursorFilter(items, { limit: 2, after: "n4" });

        assert.equal(result.edges.length, 1);
        assert.deepEqual(result.edges.map(e => e.node.id), ["n5"]);
        assert.equal(result.pageInfo.hasPreviousPage, true);
        assert.equal(result.pageInfo.hasNextPage, false);
    });

    test("returns the last page if 'before' is null", () => {
        const items = makeItems(5);

        const result = cursorFilter(items, { limit: 2, before: null });

        assert.equal(result.edges.length, 2);
        assert.deepEqual(result.edges.map(e => e.node.id), ["n5", "n4"]);
        assert.equal(result.pageInfo.hasPreviousPage, true);
        assert.equal(result.pageInfo.hasNextPage, false);
    });

    test("returns items in backward order if 'before' provided", () => {
        const items = makeItems(5);

        const result = cursorFilter(items, { limit: 2, before: "n4" });

        assert.equal(result.edges.length, 2);
        assert.deepEqual(result.edges.map(e => e.node.id), ["n3", "n2"]);
        assert.equal(result.pageInfo.hasPreviousPage, true);
        assert.equal(result.pageInfo.hasNextPage, true);
    });

    test("returns the whole list of limit is greater than length of the list", () => {
        const items = makeItems(3);

        const result = cursorFilter(items, { limit: 10 });

        assert.equal(result.edges.length, 3);
        assert.deepEqual(result.edges.map(e => e.node.id), ["n1", "n2", "n3"]);
        assert.equal(result.pageInfo.hasPreviousPage, false);
        assert.equal(result.pageInfo.hasNextPage, false);
    });

    test("handles empty collection", () => {
        const items: Item[] = [];

        const result = cursorFilter(items, { limit: 5 });

        assert.equal(result.edges.length, 0);
        assert.equal(result.pageInfo.hasPreviousPage, false);
        assert.equal(result.pageInfo.hasNextPage, false);
    });

    test("throws exception if 'after' item not found", () => {
        const items = makeItems(4);

        assert.throws(() => cursorFilter(items, { limit: 2, after: "unknown" }));
    });

    test("throws exception if 'before' item not found", () => {
        const items = makeItems(4);

        assert.throws(() => cursorFilter(items, { limit: 2, before: "unknown" }));
    });
});
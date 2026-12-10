/**
 * the mode merge of …/initialize (see scripts/initialize): what follows the extension, what the backend keeps and
 * what it is offered. run with `npm test` after a build (`node --test` on the compiled files)
 */
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { InitializeAdapter, ResourceInitialize } from "@src/types/index.js";
import { adopt, created, dismiss, getState, merge } from "../scripts/initialize/merge.js";
import * as state from "../scripts/initialize/state.js";
import { collapse, diffLines, toSplit } from "../scripts/initialize/diff.js";
import { compare } from "../scripts/initialize/compare.js";

const EXTENSION = "my_extension";
const ADMIN = "8f8b7c1e-3d6a-4c2b-9a51-0e2f4d6b7a10";
const UUID = "2c4e6a8b-1d3f-4a5c-8e7b-9f0a1b2c3d4e";

/** an item in memory - its content is stored in another form than delivered, as the editor does */
let item: Record<string, unknown> | null;
let updatedBy: string | null;
let writes: Record<string, unknown>[];

const adapter: InitializeAdapter = {
    resource: "test",
    property: { title: "Title", content: "Content", published: "Published" },
    snapshot: () => (item ? { title: item.title ?? null, content: item.content ?? null, published: item.published ?? null } : null),
    normalize: (property, value) => (property === "content" ? undefined : value ?? null),
    async write(_uuid, data, by) {
        writes.push(data);
        for (const [property, value] of Object.entries(data)) {
            item![property] = property === "content" ? { stored: value } : value;
        }
        updatedBy = by;
    },
    updatedBy: () => updatedBy
};

/** a change in the backend */
function edit(property: string, value: unknown): void {
    item![property] = value;
    updatedBy = ADMIN;
}

async function create(data: Record<string, unknown>): Promise<void> {
    item = {};
    await adapter.write(UUID, data, EXTENSION);
    writes = [];
    await created(adapter, UUID, data, EXTENSION);
}

beforeEach(async function () {
    const rows = new Map<string, ResourceInitialize>();
    state.setStore({
        getAll: async () => [...rows.values()],
        save: async (row) => void rows.set(`${row.resource}:${row.resource_uuid}`, row),
        remove: async (resource, uuid) => void rows.delete(`${resource}:${uuid}`)
    });
    await state.load();
    item = null;
    updatedBy = null;
    writes = [];
});

describe("an item the backend did not change", function () {
    it("is not written while the extension delivers the same", async function () {
        await create({ title: "Showcase", content: "<p>a</p>" });
        assert.equal(await merge(adapter, UUID, { title: "Showcase", content: "<p>a</p>" }, EXTENSION), false);
        assert.deepEqual(writes, []);
        assert.deepEqual(getState(adapter, UUID)?.property, []);
    });

    it("follows the extension", async function () {
        await create({ title: "Showcase", content: "<p>a</p>" });
        assert.equal(await merge(adapter, UUID, { title: "Built with hubsome", content: "<p>b</p>" }, EXTENSION), true);
        assert.deepEqual(writes, [{ title: "Built with hubsome", content: "<p>b</p>" }]);
        assert.deepEqual(item, { title: "Built with hubsome", content: { stored: "<p>b</p>" } });
        assert.deepEqual(getState(adapter, UUID)?.property, []);
    });
});

describe("a property changed in the backend", function () {
    it("is kept, and the version it was changed from is not offered", async function () {
        await create({ title: "Showcase" });
        edit("title", "Our references");
        assert.equal(await merge(adapter, UUID, { title: "Showcase" }, EXTENSION), false);
        assert.equal(item!.title, "Our references");
        const [title] = getState(adapter, UUID)!.property;
        assert.equal(title?.property, "title");
        assert.equal(title?.changed, true);
        assert.equal(title?.update, false);
    });

    it("is kept when the extension changes it, which offers the new version", async function () {
        await create({ title: "Showcase", content: "<p>a</p>" });
        edit("title", "Our references");
        await merge(adapter, UUID, { title: "Showcase", content: "<p>a</p>" }, EXTENSION);
        assert.equal(await merge(adapter, UUID, { title: "Built with hubsome", content: "<p>b</p>" }, EXTENSION), true);
        assert.deepEqual(writes, [{ content: "<p>b</p>" }]);
        assert.equal(item!.title, "Our references");
        const state = getState(adapter, UUID)!;
        assert.equal(state.update_count, 1);
        assert.deepEqual(state.property.map(({ property, update, preview }) => ({ property, update, preview })), [
            { property: "title", update: true, preview: "Built with hubsome" }
        ]);
    });

    it("offers a new version even if the extension changed it before the next start", async function () {
        await create({ title: "Showcase" });
        edit("title", "Our references");
        await merge(adapter, UUID, { title: "Built with hubsome" }, EXTENSION);
        assert.equal(getState(adapter, UUID)!.property[0]?.update, true);
    });

    it("no longer offers a dismissed version, but a newer one", async function () {
        await create({ title: "Showcase" });
        edit("title", "Our references");
        await merge(adapter, UUID, { title: "Built with hubsome" }, EXTENSION);
        await dismiss(adapter, UUID, "title");
        assert.equal(getState(adapter, UUID)!.property[0]?.update, false);
        await merge(adapter, UUID, { title: "Built with hubsome" }, EXTENSION);
        assert.equal(getState(adapter, UUID)!.property[0]?.update, false);
        await merge(adapter, UUID, { title: "Made with hubsome" }, EXTENSION);
        assert.equal(getState(adapter, UUID)!.property[0]?.update, true);
        assert.equal(item!.title, "Our references");
    });

    it("follows the extension again once its version is taken over", async function () {
        await create({ title: "Showcase", content: "<p>a</p>" });
        edit("title", "Our references");
        edit("content", { stored: "<p>mine</p>" });
        await merge(adapter, UUID, { title: "Built with hubsome", content: "<p>a</p>" }, EXTENSION);
        await adopt(adapter, UUID, "title", ADMIN);
        assert.equal(item!.title, "Built with hubsome");
        assert.deepEqual(item!.content, { stored: "<p>mine</p>" });
        assert.deepEqual(getState(adapter, UUID)!.property.map(({ property }) => property), ["content"]);
        await merge(adapter, UUID, { title: "Made with hubsome", content: "<p>a</p>" }, EXTENSION);
        assert.equal(item!.title, "Made with hubsome");
    });

    it("takes over every changed property without one given", async function () {
        await create({ title: "Showcase", content: "<p>a</p>", published: true });
        edit("title", "Our references");
        edit("content", { stored: "<p>mine</p>" });
        await adopt(adapter, UUID, null, ADMIN);
        assert.deepEqual(writes, [{ title: "Showcase", content: "<p>a</p>" }]);
        assert.deepEqual(getState(adapter, UUID)!.property, []);
    });

    it("counts as unchanged once it holds what the extension delivers", async function () {
        await create({ title: "Showcase" });
        edit("title", "Built with hubsome");
        await merge(adapter, UUID, { title: "Built with hubsome" }, EXTENSION);
        assert.deepEqual(getState(adapter, UUID)!.property, []);
        await merge(adapter, UUID, { title: "Made with hubsome" }, EXTENSION);
        assert.equal(item!.title, "Made with hubsome");
    });
});

describe("an item kept with sync before", function () {
    it("follows the extension when no one else saved it", async function () {
        item = { title: "Showcase", content: { stored: "<p>a</p>" } };
        updatedBy = EXTENSION;
        await merge(adapter, UUID, { title: "Built with hubsome", content: "<p>b</p>" }, EXTENSION);
        assert.deepEqual(item, { title: "Built with hubsome", content: { stored: "<p>b</p>" } });
    });

    it("keeps what differs from the extension when it was saved in the backend", async function () {
        item = { title: "Our references", content: { stored: "<p>mine</p>" }, published: true };
        updatedBy = ADMIN;
        assert.equal(await merge(adapter, UUID, { title: "Showcase", content: "<p>a</p>", published: true }, EXTENSION), false);
        assert.deepEqual(item, { title: "Our references", content: { stored: "<p>mine</p>" }, published: true });
        const state = getState(adapter, UUID)!;
        assert.deepEqual(state.property.map(({ property }) => property), ["title", "content"]);
        assert.equal(state.update_count, 0);
    });
});

describe("the record of an item", function () {
    it("leaves a property to the backend once the extension no longer delivers it", async function () {
        await create({ title: "Showcase", published: true });
        edit("published", false);
        await merge(adapter, UUID, { title: "Showcase" }, EXTENSION);
        assert.deepEqual(getState(adapter, UUID)!.property, []);
        assert.deepEqual(Object.keys(state.get("test", UUID)!.delivered), ["title"]);
    });

    it("is found by a delivered value", async function () {
        await create({ title: "Showcase" });
        assert.equal(state.findDelivered("test", EXTENSION, "title", "Showcase")?.resource_uuid, UUID);
        assert.equal(state.findDelivered("test", "other", "title", "Showcase"), null);
    });
});

describe("the comparison", function () {
    it("ignores the order of keys and empty values", function () {
        assert.equal(state.equal({ a: 1, b: null }, { a: 1 }), true);
        assert.equal(state.equal({ b: [1, 2], a: "x" }, { a: "x", b: [1, 2] }), true);
        assert.equal(state.equal(undefined, null), true);
        assert.equal(state.equal([1, 2], [2, 1]), false);
    });
});

describe("the comparison of lines", function () {
    const types = (line: { type: string }[]) => line.map((item) => item.type).join(",");

    it("keeps the common lines and marks what only one side has", function () {
        const line = diffLines(["a", "b", "c"], ["a", "x", "c", "d"]);
        assert.equal(types(line), "same,removed,added,same,added");
        assert.deepEqual(line.map((item) => [item.sign, item.text, item.number_current, item.number_delivered]), [
            [" ", "a", 1, 1],
            ["-", "b", 2, null],
            ["+", "x", null, 2],
            [" ", "c", 3, 3],
            ["+", "d", null, 4]
        ]);
    });

    it("compares empty sides", function () {
        assert.equal(types(diffLines([], ["a"])), "added");
        assert.equal(types(diffLines(["a"], [])), "removed");
        assert.deepEqual(diffLines([], []), []);
    });

    it("puts the lines of a change next to each other", function () {
        const row = toSplit(diffLines(["a", "b", "c", "e"], ["a", "x", "e"]));
        assert.deepEqual(row.map(({ type, current, delivered }) => [type, current?.text ?? null, delivered?.text ?? null]), [
            ["same", "a", "a"],
            ["change", "b", "x"],
            ["change", "c", null],
            ["same", "e", "e"]
        ]);
    });

    it("collapses the unchanged lines far from a change", function () {
        const current = Array.from({ length: 20 }, (_item, index) => `line ${index + 1}`);
        const delivered = [...current];
        delivered[10] = "changed";
        const line = collapse(diffLines(current, delivered), (count) => ({ type: "skip", count }) as never);
        assert.equal(types(line), "skip,same,same,same,removed,added,same,same,same,skip");
        assert.equal((line[0] as { count?: number }).count, 7);
        assert.equal((line[line.length - 1] as { count?: number }).count, 6);
    });
});

describe("the comparison of a property", function () {
    it("shows a short value as a whole, a switch to translate", async function () {
        await create({ title: "Showcase", published: true });
        edit("title", "Our references");
        edit("published", false);
        const title = compare(adapter, UUID, "title");
        assert.equal(title.type, "value");
        assert.equal(title.current, "Our references");
        assert.equal(title.delivered, "Showcase");
        const published = compare(adapter, UUID, "published");
        assert.deepEqual([published.current, published.delivered, published.translate], ["Off", "On", true]);
    });

    it("compares a longer value line by line, in the form the adapter presents it", async function () {
        await create({ content: "<h1>a</h1>\n<p>b</p>" });
        edit("content", { stored: "<h1>a</h1>\n<!-- mine -->\n<p>b</p>" });
        const content = compare(
            { ...adapter, present: (_property, value) => ({ type: "lines", line: String((value as { stored?: string })?.stored ?? value).split("\n") }) },
            UUID,
            "content"
        );
        assert.equal(content.type, "lines");
        assert.deepEqual([content.removed, content.added], [1, 0]);
        assert.deepEqual(content.unified.map((item) => item.sign + item.text), [" <h1>a</h1>", "-<!-- mine -->", " <p>b</p>"]);
        assert.equal(content.update, false);
    });

    it("refuses a property the extension does not keep", async function () {
        await create({ title: "Showcase" });
        assert.throws(() => compare(adapter, UUID, "content"));
    });
});

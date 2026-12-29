/** what goes along with a deleted item of a resource of hubsome, by the `on_delete` of the fields pointing at it - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { FieldOnDelete } from "@src/types/index.js";

import { boot, connection, createArticle, disconnect, get, hook, reason, restoreConsole } from "./support.js";

type Item = Record<string, any> & { uuid: string };
type Type = "select" | "multi_select";

let count = 0;

/** a new item of a resource of hubsome, and its delete */
const target: Record<string, { create: () => Promise<Item>; remove: (uuid: string) => Promise<void> }> = {
    article: {
        create: () => createArticle({ price: 1 }),
        remove: uuid => hook["article/delete"](uuid)
    },
    tag: {
        create: async () => await hook["tag/create"]({ name: `Tag ${++count}`, slug: `tag-${count}`, created_by: "setup" } as never) as unknown as Item,
        remove: uuid => hook["tag/delete"](uuid)
    },
    page: {
        create: async () => await hook["page/create"]({ slug: `target-${++count}`, title: "Target", published: true, content: [], created_by: "setup" } as never) as unknown as Item,
        remove: uuid => hook["page/delete"](uuid)
    }
};

/** a custom resource whose field `ref` points at a resource of hubsome */
async function createPointing(source: string, type: Type, onDelete: FieldOnDelete): Promise<string> {
    const code = `p_${source}_${onDelete}_${type === "select" ? "one" : "many"}`;
    await hook["resource/initialize"]({
        code, name: code, template: "shared", created_by: "setup",
        field: [{ resource: code, code: "ref", name: "ref", type, source_resource: source, on_delete: onDelete, created_by: "setup" }]
    } as never);
    return code;
}

const point = async (code: string, type: Type, uuid: string) =>
    (await hook["shared/create"]({ created_by: "setup", ref: type === "select" ? uuid : [uuid] } as never, code) as unknown as Item).uuid;
const exists = async (resource: string, uuid: string) => (await connection.query(`SELECT 1 FROM "${resource}" WHERE uuid = $1`, [uuid])).rowCount === 1;
const links = async (code: string, uuid: string) => (await connection.query("SELECT 1 FROM resource_has_resource WHERE source_resource = $1 AND source_resource_uuid = $2", [code, uuid])).rowCount;
const cached = (code: string, uuid: string) => get<Item>(code).find(item => item.uuid === uuid);

before(async function () {
    await boot();
    restoreConsole();
});

after(async function () {
    await disconnect();
    setImmediate(() => process.exit());
});

for (const [source, { create, remove }] of Object.entries(target)) {
    describe(`a deleted ${source}`, function () {
        for (const type of ["select", "multi_select"] as const) {
            it(`is kept, takes along or is taken out of a ${type}`, async function () {
                const restrict = await createPointing(source, type, "restrict");
                const kept = await create();
                const holding = await point(restrict, type, kept.uuid);
                assert.equal(await reason(() => remove(kept.uuid)), "in_use");
                assert.ok(await exists(source, kept.uuid));
                await hook["shared/delete"](holding, restrict);
                assert.equal(await reason(() => remove(kept.uuid)), null);
                assert.ok(!await exists(source, kept.uuid));

                const cascade = await createPointing(source, type, "cascade");
                const [gone, other] = [await create(), await create()];
                const along = [await point(cascade, type, gone.uuid), await point(cascade, type, gone.uuid)];
                const stays = await point(cascade, type, other.uuid);
                await remove(gone.uuid);
                for (const uuid of along) {
                    assert.ok(!await exists(cascade, uuid) && !cached(cascade, uuid));
                }
                assert.ok(await exists(cascade, stays) && await exists(source, other.uuid));

                const nullify = await createPointing(source, type, "nullify");
                const taken = await create();
                const emptied = await point(nullify, type, taken.uuid);
                await remove(taken.uuid);
                assert.ok(await exists(nullify, emptied) && !await exists(source, taken.uuid));
                assert.equal(await links(nullify, emptied), 0);
                assert.equal((cached(nullify, emptied)!.ref ?? []).length, 0);
            });
        }
    });
}

describe("a delete hubsome refuses on its own", function () {
    it("takes nothing along", async function () {
        const page = get<Item>("page").find(item => item.default)!;
        const code = await createPointing("page", "select", "cascade");
        const uuid = await point(code, "select", page.uuid);
        assert.match((await reason(() => hook["page/delete"](page.uuid)))!, /default page/);
        assert.ok(await exists(code, uuid));
    });
});

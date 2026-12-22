/**
 * the routes /api/status, /api/media and /api/linkage answer an error with its status and a code (see docs/api.md,
 * Errors) - not every error as 500. the routes are run with a request and an answer made up here.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

// the routes reach the hooks, which only load after the core (circular imports)
import "../scripts/core/index.js";
import type { API } from "@src/types/index.js";
import routeMedia, { toMediaOption } from "../routes/api/media.js";
import routeStatus from "../routes/api/status.js";
import { toLinkageResource } from "../routes/api/linkage.js";
import { sendError } from "../routes/api/shared.js";
import { StatusError } from "../scripts/shared/status.js";
import { mediaFile, resetCache, seedCache, setting } from "./support/cache.js";

const none = { create: false, read: false, update: false, delete: false };

function api(resource: Record<string, unknown> = { page: { active: true, filter: { query: null }, property: { mode: null, key: null }, permission: { ...none, read: true } } }, unpublished = false): API {
    return {
        uuid: "api-1",
        active: true,
        config: {
            access: { permission: { ...none, read: true }, unpublished },
            property: { mode: "exclude", key: null },
            resource
        }
    } as unknown as API;
}

type Answer = { code: number; body: any };

/**
 * runs the handler of a route of the router with the query and the key given
 */
async function run(router: any, path: string, query: Record<string, unknown>, apiData: API | null): Promise<Answer> {
    const layer = router.stack.find((item: any) => item.route?.path === path);
    assert.ok(layer, path);
    const handler = layer.route.stack.at(-1).handle;
    const answer: Answer = { code: 0, body: null };
    const res: any = {
        locals: { session: { api: apiData }, execution_start: performance.now() },
        status(code: number) {
            answer.code = code;
            return res;
        },
        json(body: unknown) {
            answer.body = body;
            return res;
        },
        setHeader() {}
    };
    await handler({ query, body: undefined, method: "GET" }, res, () => {});
    return answer;
}

beforeEach(function () {
    resetCache();
    seedCache({
        setting: setting(),
        page: [
            { uuid: "p1", _resource: "page", published: true },
            { uuid: "p2", _resource: "page", published: false }
        ],
        file: [
            mediaFile({ path: "/page/p1/avatar", name: "avatar", extension: "webp", config: { hidden: true } }),
            mediaFile({ path: "/page/p2/avatar", name: "avatar", extension: "webp", config: { hidden: true } })
        ]
    });
});
afterEach(() => resetCache());

describe("GET /api/media/get", function () {
    it("answers the media of an item the key reaches", async function () {
        const answer = await run(routeMedia, "/get", { resource: "page", resource_uuid: "p1", type: "avatar" }, api());
        assert.equal(answer.code, 200);
        assert.equal(answer.body.data, "/media/page/p1/avatar/avatar.webp");
    });

    it("answers 422 for options that do not fit", async function () {
        for (const query of [
            { type: "avatar" },
            { resource: "page", resource_uuid: "p1", as: "file" },
            { resource: "page", resource_uuid: "p1", output: "index" },
            { resource: "page", resource_uuid: "p1", output: "index", at: "one" },
            { resource: ["page", "post"], resource_uuid: "p1" },
            { resource: "page", resource_uuid: "p1", format: "gif", type: "avatar" }
        ]) {
            const answer = await run(routeMedia, "/get", query, api());
            assert.equal(answer.code, 422, JSON.stringify(query));
            assert.equal(answer.body.status, "error");
        }
    });

    it("answers 403 for a resource that is off for the key", async function () {
        const answer = await run(routeMedia, "/get", { resource: "member", resource_uuid: "m1" }, api());
        assert.equal(answer.code, 403);
        assert.equal(answer.body.code, "resource_not_active");
    });

    it("answers 404 for an item out of reach, unknown or without media", async function () {
        for (const query of [
            { resource: "page", resource_uuid: "p2", type: "avatar" },
            { resource: "page", resource_uuid: "p9", type: "avatar" },
            { resource: "page", resource_uuid: "p1", type: "cover" }
        ]) {
            const answer = await run(routeMedia, "/get", query, api());
            assert.equal(answer.code, 404, JSON.stringify(query));
            assert.equal(answer.body.code, "not_found");
        }
        const reached = await run(routeMedia, "/get", { resource: "page", resource_uuid: "p2", type: "avatar" }, api(undefined, true));
        assert.equal(reached.code, 200);
    });

    it("takes no context from the query", function () {
        const option = toMediaOption({ resource: "page", resource_uuid: "p1", context: { _resource: "member", uuid: "m1" } } as any);
        assert.equal("context" in option, false);
    });

    it("answers 401 without a key", async function () {
        const answer = await run(routeMedia, "/get", { resource: "page", resource_uuid: "p1" }, null);
        assert.equal(answer.code, 401);
        assert.equal(answer.body.code, "api_required");
    });
});

describe("GET /api/status/access", function () {
    it("answers 401 without a key", async function () {
        const answer = await run(routeStatus, "/access", {}, null);
        assert.equal(answer.code, 401);
        assert.equal(answer.body.code, "api_required");
    });
});

describe("POST /api/linkage/initialize", function () {
    it("takes a code or a list of codes", function () {
        assert.deepEqual(toLinkageResource({ resource: "page" }), ["page"]);
        assert.deepEqual(toLinkageResource({ resource: ["page", "post"] }), ["page", "post"]);
    });

    it("answers 422 without a resource or with one that is no code", function () {
        for (const body of [undefined, {}, { resource: "" }, { resource: [] }, { resource: [1] }, { resource: { code: "page" } }]) {
            assert.throws(() => toLinkageResource(body), (error: unknown) => error instanceof StatusError && error.code === 422, JSON.stringify(body));
        }
    });
});

describe("sendError", function () {
    it("keeps the status of a known error and hides an unknown one behind 500", function () {
        const answer: Answer = { code: 0, body: null };
        const res: any = {
            locals: {},
            status(code: number) {
                answer.code = code;
                return res;
            },
            json(body: unknown) {
                answer.body = body;
                return res;
            }
        };
        sendError(res, new StatusError(403, "token_invalid", "token not found for resource"));
        assert.deepEqual([answer.code, answer.body.code, answer.body.error], [403, "token_invalid", "token not found for resource"]);
        const trace = console.trace;
        console.trace = () => {};
        try {
            sendError(res, new Error("secret detail of the database"));
        } finally {
            console.trace = trace;
        }
        assert.equal(answer.code, 500);
        assert.equal(answer.body.error, "the request failed");
    });
});

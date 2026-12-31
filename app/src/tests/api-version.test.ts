/**
 * the versions of the api (see api/version.ts, docs/api.md#versions) and the path segments below `/api` the core answers
 * itself (api/reserved.ts). run with `npm test` after a build (`node --test` on the compiled files). there are no
 * breaking changes yet - the tests add their own below the current version and take them away again
 */
import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { ApiVersionChange } from "@src/types/index.js";

import {
    apiVersionChange,
    apiVersionCurrent,
    apiVersionSupported,
    toApiVersion,
    toVersionRequest,
    toVersionResponse
} from "../scripts/api/version.js";
import { apiSegmentReserved, assertApiPathFree, getApiSegment, isApiSegmentReserved } from "../scripts/api/reserved.js";

/** a version older than the current one - the changes the tests add came after it */
const OLD = apiVersionCurrent - 1;

function addChange(change: Partial<ApiVersionChange> & Pick<ApiVersionChange, "version">): void {
    apiVersionChange.push({ description: `change of v${change.version}`, resource: ["article"], ...change });
}

afterEach(() => {
    apiVersionChange.length = 0;
});

describe("toApiVersion", function () {
    it("reads the version a path segment names", function () {
        assert.equal(toApiVersion("v1"), 1);
        assert.equal(toApiVersion("v2"), 2);
        assert.equal(toApiVersion("v10"), 10);
    });

    it("names no version for anything else", function () {
        for (const segment of [undefined, "", "v", "1", "V1", "v1.1", "v-1", "v1a", "av1", " v1", "v1 ", "version1", "article"]) {
            assert.equal(toApiVersion(segment), null, JSON.stringify(segment));
        }
    });

    it("serves the current version", function () {
        assert.ok(apiVersionSupported.includes(apiVersionCurrent));
        assert.ok(apiVersionSupported.every(version => Number.isInteger(version) && version >= 1 && version <= apiVersionCurrent));
    });
});

describe("toVersionRequest and toVersionResponse", function () {
    it("leave a request and an answer of the current version as they are", function () {
        addChange({ version: apiVersionCurrent, request: () => "lifted", response: () => ({ laid: "back" }) });
        const body = { name: "Website" };
        assert.equal(toVersionRequest(body, { version: apiVersionCurrent, resource: "article" }), body);
        assert.equal(toVersionResponse(body, { version: apiVersionCurrent, resource: "article" }), body);
        assert.equal(toVersionRequest(body, { version: apiVersionCurrent + 1, resource: "article" }), body);
    });

    it("leave what an extension or a custom resource answers as it is", function () {
        addChange({ version: apiVersionCurrent, request: () => "lifted", response: () => ({ laid: "back" }) });
        const body = { name: "Website" };
        assert.equal(toVersionRequest(body, { version: OLD, resource: null }), body);
        assert.equal(toVersionResponse(body, { version: OLD, resource: null }), body);
    });

    it("lift an older request only for the resources a change touches", function () {
        addChange({ version: apiVersionCurrent, resource: ["article"], request: body => ({ ...(body as object), lifted: true }) });
        assert.deepEqual(toVersionRequest({ name: "Website" }, { version: OLD, resource: "article" }), { name: "Website", lifted: true });
        assert.deepEqual(toVersionRequest({ name: "Website" }, { version: OLD, resource: "page" }), { name: "Website" });
    });

    it("lift a request oldest change first, lay an answer back newest first", function () {
        const order: string[] = [];
        // added out of order on purpose
        addChange({
            version: apiVersionCurrent,
            request: body => { order.push(`up v${apiVersionCurrent}`); return [...(body as string[]), "b"]; },
            response: body => { order.push(`down v${apiVersionCurrent}`); return { ...body, trail: [...(body.trail as string[]), "b"] }; }
        });
        addChange({
            version: apiVersionCurrent - 1,
            request: body => { order.push(`up v${apiVersionCurrent - 1}`); return [...(body as string[]), "a"]; },
            response: body => { order.push(`down v${apiVersionCurrent - 1}`); return { ...body, trail: [...(body.trail as string[]), "a"] }; }
        });
        const context = { version: apiVersionCurrent - 2, resource: "article" };
        assert.deepEqual(toVersionRequest([], context), ["a", "b"]);
        assert.deepEqual(toVersionResponse({ trail: [] }, context), { trail: ["b", "a"] });
        assert.deepEqual(order, [`up v${apiVersionCurrent - 1}`, `up v${apiVersionCurrent}`, `down v${apiVersionCurrent}`, `down v${apiVersionCurrent - 1}`]);
        // the changes are kept in the order they were added
        assert.deepEqual(apiVersionChange.map(change => change.version), [apiVersionCurrent, apiVersionCurrent - 1]);
    });

    it("skip a change of the version asked for and those before it", function () {
        addChange({ version: OLD, request: () => "too old", response: () => ({ too: "old" }) });
        const body = { name: "Website" };
        assert.equal(toVersionRequest(body, { version: OLD, resource: "article" }), body);
        assert.equal(toVersionResponse(body, { version: OLD, resource: "article" }), body);
    });

    it("skip what a change does not lay back", function () {
        addChange({ version: apiVersionCurrent, response: body => ({ ...body, down: true }) });
        addChange({ version: apiVersionCurrent, request: body => ({ ...(body as object), up: true }) });
        assert.deepEqual(toVersionRequest({}, { version: OLD, resource: "article" }), { up: true });
        assert.deepEqual(toVersionResponse({}, { version: OLD, resource: "article" }), { down: true });
    });

    it("hand a change the context of the request", function () {
        const seen: unknown[] = [];
        addChange({ version: apiVersionCurrent, response: (body, context) => { seen.push(context); return body; } });
        toVersionResponse({}, { version: OLD, resource: "article", status: 404 });
        assert.deepEqual(seen, [{ version: OLD, resource: "article", status: 404 }]);
    });
});

describe("getApiSegment", function () {
    it("takes the first segment of a path, in lower case", function () {
        assert.equal(getApiSegment("/placeholder/:uuid/view"), "placeholder");
        assert.equal(getApiSegment("placeholder"), "placeholder");
        assert.equal(getApiSegment("//Health/"), "health");
        assert.equal(getApiSegment("/V1/article"), "v1");
    });

    it("finds none in an empty path", function () {
        assert.equal(getApiSegment(""), null);
        assert.equal(getApiSegment("/"), null);
        assert.equal(getApiSegment("///"), null);
    });
});

describe("isApiSegmentReserved", function () {
    it("reserves what the core answers itself, in any case", function () {
        for (const segment of apiSegmentReserved) {
            assert.equal(isApiSegmentReserved(segment), true, segment);
            assert.equal(isApiSegmentReserved(segment.toUpperCase()), true, segment);
        }
    });

    it("reserves the resources of hubsome the api serves", function () {
        for (const segment of ["article", "page", "user", "api", "setting", "Member"]) {
            assert.equal(isApiSegmentReserved(segment), true, segment);
        }
    });

    it("reserves every version, served or not", function () {
        for (const segment of ["v1", "V1", "v2", "v99"]) {
            assert.equal(isApiSegmentReserved(segment), true, segment);
        }
    });

    it("leaves the rest to the extensions and the custom resources", function () {
        for (const segment of ["project", "placeholder", "healthcheck", "v", "version", "v1beta", ""]) {
            assert.equal(isApiSegmentReserved(segment), false, segment);
        }
        assert.equal(isApiSegmentReserved(null), false);
        assert.equal(isApiSegmentReserved(undefined), false);
    });
});

describe("assertApiPathFree", function () {
    it("lets an extension take a path the core does not answer", function () {
        assertApiPathFree("/project/:uuid", "the endpoint");
        assertApiPathFree("/", "the endpoint");
    });

    it("refuses a path the core answers itself, naming what asked for it", function () {
        for (const path of ["/health", "/Status/x", "/article/:uuid", "/v2/project", "media"]) {
            assert.throws(() => assertApiPathFree(path, "the endpoint of my_extension"), (error: unknown) => {
                assert.equal(typeof error, "string");
                assert.match(error as string, /^the endpoint of my_extension can not use "/);
                return true;
            }, path);
        }
    });
});

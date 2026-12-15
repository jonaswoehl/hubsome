/**
 * the paths a request may name for a later redirect or the link of a mail (see shared/redirect.ts) - they have to stay
 * on the instance, never lead to another host.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { getPathLocal } from "../scripts/shared/redirect.js";

const origin = "https://hubsome.example";

/** where a browser ends up for a redirect to the path from a page of the instance */
function resolve(value: string): URL {
    return new URL(value, `${origin}/signin`);
}

describe("local redirect path", function () {
    it("takes paths of the instance", function () {
        for (const value of ["/", "/account", "/account/orders?page=2", "/page#section", "/a/b/../c", "/search?q=https://other.example", "/%2F%2Fevil.example", "/.//evil.example"]) {
            assert.equal(getPathLocal(value), value, value);
            assert.equal(resolve(value).origin, origin, value);
        }
    });

    it("refuses addresses of another host", function () {
        for (const value of ["https://evil.example", "http://evil.example/path", "HTTPS://evil.example", "javascript:alert(1)", "data:text/html,hi", "evil.example", "mailto:a@evil.example"]) {
            assert.equal(getPathLocal(value), null, value);
        }
    });

    it("refuses protocol-relative addresses", function () {
        for (const value of ["//evil.example", "//evil.example/path", "///evil.example", "//", "// evil.example"]) {
            assert.equal(getPathLocal(value), null, value);
        }
    });

    it("refuses backslashes, which browsers read as slashes", function () {
        for (const value of ["/\\evil.example", "\\\\evil.example", "\\/evil.example", "/\\/evil.example", "/path\\to"]) {
            assert.equal(getPathLocal(value), null, value);
        }
    });

    it("refuses control characters that browsers drop", function () {
        for (const value of ["/\t/evil.example", "/\n/evil.example", "/\r/evil.example", "/\u0000/evil.example", "/\u007f", "/\t\\evil.example"]) {
            assert.equal(getPathLocal(value), null, JSON.stringify(value));
        }
    });

    it("refuses what does not start with a slash, even after a space", function () {
        for (const value of ["", " /account", " //evil.example", "account", "./account", "../account"]) {
            assert.equal(getPathLocal(value), null, JSON.stringify(value));
        }
    });

    it("refuses what is no string", function () {
        for (const value of [null, undefined, 1, true, {}, ["/account"], new URL(origin)]) {
            assert.equal(getPathLocal(value), null, String(value));
        }
    });

    it("never leads to another host, encoded or not", function () {
        // percent-encoded slashes and backslashes are kept as they are, so they stay in the path
        const candidate = [
            "//evil.example",
            "/\\evil.example",
            "/%2fevil.example",
            "/%2F%2Fevil.example",
            "/%5Cevil.example",
            "/%5C%5Cevil.example",
            "/%09/evil.example",
            "/%0a/evil.example",
            "/@evil.example",
            "/.//evil.example",
            "/..//evil.example",
            "/./\\evil.example",
            "/　/evil.example",
            "/／／evil.example",
            "https:/evil.example",
            "https:evil.example"
        ];
        for (const value of candidate) {
            const local = getPathLocal(value);
            if (local !== null) {
                assert.equal(resolve(local).origin, origin, value);
                assert.equal(new URL(local, origin).origin, origin, value);
            }
        }
    });
});

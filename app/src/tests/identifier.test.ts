/**
 * the rules of an id (the `code` of an item), shared by the hooks and the partial `input/id` - see shared/identifier.ts.
 * run with `npm test` after a build (`node --test` on the compiled files). without a cache, nothing counts as taken
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { assert as assertIdentifier, check, format } from "../scripts/shared/identifier.js";

describe("identifier", function () {
    it("takes lowercase letters, digits, _ and - by default", function () {
        assert.equal(check("role", "editor"), null);
        assert.equal(check("role", "editor_2"), null);
        assert.equal(check("payment_method", "paypal-default"), null);
        assert.equal(check("ai_instance", "1st"), null);
    });

    it("refuses an empty id, spaces, upper case and other characters", function () {
        assert.equal(check("role", "")?.message, "Enter an ID.");
        assert.equal(check("role", undefined)?.message, "Enter an ID.");
        assert.equal(check("role", "my role")?.message, "The ID may not contain spaces.");
        assert.notEqual(check("role", "Editor"), null);
        assert.notEqual(check("role", "editör"), null);
        assert.notEqual(check("role", "a.b"), null);
        assert.notEqual(check("role", "-editor"), null);
    });

    it("refuses a hyphen in an id that templates use as a name", function () {
        for (const resource of ["template", "global", "field"]) {
            assert.notEqual(check(resource, "order-created"), null);
            assert.notEqual(check(resource, "1st"), null);
            assert.equal(check(resource, "order_created"), null);
        }
    });

    it("limits the id of a resource to 50 characters, starting with a letter", function () {
        assert.equal(check("resource", "project-book"), null);
        assert.equal(check("resource", "a".repeat(50)), null);
        assert.equal(format(check("resource", "a".repeat(51))!), "The ID may have at most 50 characters.");
        assert.notEqual(check("resource", "1project"), null);
    });

    it("refuses the columns every item of a field's resource has", function () {
        assert.equal(format(check("field", "uuid")!), "The ID uuid is reserved.");
    });

    it("takes an id that is allowed anyway, e.g. the current one of an item in a form", function () {
        assert.equal(check("role", "Legacy Role", { allow: ["Legacy Role"] }), null);
    });

    it("throws the problem for the hooks", function () {
        assert.throws(() => assertIdentifier("role", "my role"), /^invalid role id my role: The ID may not contain spaces\.$/);
        assert.doesNotThrow(() => assertIdentifier("role", "editor"));
    });
});

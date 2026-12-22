/**
 * a default template keeps its type, kind and code, as hubsome finds it by them - see hook/template/locked.ts. run with
 * `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { assertUnlocked, getLockedChange } from "../scripts/hook/template/locked.js";
import { StatusError } from "../scripts/shared/status.js";

const invoice = { default: true, type: "view", kind: "document", code: "invoice" } as const;

describe("template locked", function () {
    it("lets a default template keep its type, kind and code", function () {
        assert.deepEqual(getLockedChange(invoice, { type: "view", kind: "document", code: "invoice" }), []);
        assert.doesNotThrow(() => assertUnlocked(invoice, { ...invoice }));
    });

    it("names what a default template must not change", function () {
        assert.deepEqual(getLockedChange(invoice, { type: "view", kind: "document", code: "rechnung" }), ["code"]);
        assert.deepEqual(getLockedChange(invoice, { type: "partial", kind: "email", code: "invoice" }), ["type", "kind"]);
    });

    it("counts a missing value as a change, as the update would empty it", function () {
        assert.deepEqual(getLockedChange(invoice, {}), ["type", "kind", "code"]);
    });

    it("refuses the change with the reason template_default_locked", function () {
        assert.throws(
            () => assertUnlocked(invoice, { type: "view", kind: "email", code: "invoice" }),
            (error: unknown) => error instanceof StatusError
                && error.reason === "template_default_locked"
                && error.code === 422
                && JSON.stringify(error.data) === JSON.stringify({ locked: ["kind"] })
        );
    });

    it("lets a template of its own change all of them", function () {
        const own = { default: false, type: "partial", kind: "email", code: "footer" } as const;
        assert.deepEqual(getLockedChange(own, { type: "view", kind: "document", code: "letter" }), []);
    });
});

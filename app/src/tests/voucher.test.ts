/**
 * the price once a voucher is applied - see hook/voucher/calculate.ts. `voucher/validate` reads the voucher and its
 * redemptions from the database (no cache), so it is left to the integration tests.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import calculate from "../scripts/hook/voucher/calculate.js";

describe("voucher/calculate", function () {
    it("a free voucher leaves nothing to pay", function () {
        assert.equal(calculate({ type: "free", value: null } as any, 49.99), 0);
        assert.equal(calculate({ type: "free", value: 10 } as any, 0), 0);
    });

    it("a percentage voucher takes its share of the amount", function () {
        assert.equal(calculate({ type: "percentage", value: 10 } as any, 100), 90);
        assert.equal(calculate({ type: "percentage", value: 25 } as any, 19.99), 14.99);
        assert.equal(calculate({ type: "percentage", value: 0 } as any, 20), 20);
        // a value as the database hands it over (numeric as string)
        assert.equal(calculate({ type: "percentage", value: "50" } as any, 30), 15);
    });

    it("a percentage below 0 takes nothing, one above 100 takes everything", function () {
        assert.equal(calculate({ type: "percentage", value: -20 } as any, 50), 50);
        assert.equal(calculate({ type: "percentage", value: 100 } as any, 50), 0);
        assert.equal(calculate({ type: "percentage", value: 150 } as any, 50), 0);
    });

    it("a fixed voucher takes its value off the amount", function () {
        assert.equal(calculate({ type: "fixed", value: 5 } as any, 20), 15);
        assert.equal(calculate({ type: "fixed", value: "2.50" } as any, 10), 7.5);
        assert.equal(calculate({ type: "fixed", value: null } as any, 10), 10);
    });

    it("a negative fixed value adds nothing, a value above the amount leaves 0", function () {
        assert.equal(calculate({ type: "fixed", value: -5 } as any, 20), 20);
        assert.equal(calculate({ type: "fixed", value: 25 } as any, 20), 0);
        assert.equal(calculate({ type: "fixed", value: 20 } as any, 20), 0);
    });

    it("rounds the result to cents", function () {
        // 0.3 - 0.1 is 0.19999999999999998 in floating point
        assert.equal(calculate({ type: "fixed", value: 0.1 } as any, 0.3), 0.2);
        assert.equal(calculate({ type: "percentage", value: 10 } as any, 10.05), 9.05);
        assert.equal(calculate({ type: "percentage", value: 33 } as any, 10), 6.7);
        assert.equal(calculate({ type: "percentage", value: 50 } as any, 1.01), 0.51);
    });

    it("rounds half a cent up for every amount", function () {
        // 1.005 and 3.915 are 1.00499… and 3.91499… in floating point - while 50 % of 1.01 (0.505) becomes 0.51
        assert.equal(calculate({ type: "percentage", value: 50 } as any, 2.01), 1.01);
        assert.equal(calculate({ type: "percentage", value: 10 } as any, 4.35), 3.92);
    });

    it("never goes below 0, even for a negative amount", function () {
        assert.equal(calculate({ type: "percentage", value: 10 } as any, -10), 0);
        assert.equal(calculate({ type: "fixed", value: 1 } as any, -10), 0);
    });

    it("applies a voucher of the duration once to the first payment only", function () {
        const once = { type: "percentage", value: 50, duration: "once" } as any;
        assert.equal(calculate(once, 20), 10);
        assert.equal(calculate(once, 20, { recurring: false }), 10);
        assert.equal(calculate(once, 20, { recurring: true }), 20);
        assert.equal(calculate({ type: "free", duration: "once" } as any, 9.99, { recurring: true }), 9.99);
    });

    it("applies a voucher of the duration forever - or without one - to every payment", function () {
        assert.equal(calculate({ type: "percentage", value: 50, duration: "forever" } as any, 20, { recurring: true }), 10);
        assert.equal(calculate({ type: "fixed", value: 5 } as any, 20, { recurring: true }), 15);
    });

    it("refuses an unknown type", function () {
        assert.throws(() => calculate({ type: "bogo", value: 1 } as any, 10), (error) => error === "invalid voucher type bogo");
        assert.throws(() => calculate({ type: undefined, value: 1 } as any, 10), /invalid voucher type/);
    });
});

/**
 * the discount of a voucher in a cart and an order, the order numbers - see shared/discount.ts,
 * database/order/shared.ts (`getOrderTotal`) and database/setting/core/order.ts (the order numbers).
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import calculate from "../scripts/hook/voucher/calculate.js";
import { allocateDiscount, getDiscountedTotal, toGross } from "../scripts/shared/discount.js";
import { getOrderTotal } from "../scripts/database/order/shared.js";
import {
    getReferencePeriod,
    getReferenceVariables,
    hasNumberVariable,
    padReferenceNumber,
    renderReferenceNumber
} from "../scripts/database/setting/core/order.js";

/** the reduce function of a voucher, as the cart passes it */
function voucher(type: "free" | "fixed" | "percentage", value: number | null) {
    return (gross: number) => calculate({ type, value } as any, gross);
}

function sum(values: (number | undefined)[]): number {
    return Math.round(values.reduce<number>((total, value) => total + (value ?? 0), 0) * 100) / 100;
}

describe("discount allocateDiscount", function () {
    it("takes a percentage off the gross of every line", function () {
        // 100 net at 19 % (119 gross) and 50 net at 7 % (53.50 gross) - 10 % of 172.50 are 17.25
        const discount = allocateDiscount(
            [{ net: 100, rate: 19, eligible: true }, { net: 50, rate: 7, eligible: true }],
            voucher("percentage", 10)
        );
        assert.equal(sum(discount.map(item => item?.gross)), 17.25);
        assert.deepEqual(discount[0], { net: 10, gross: 11.9 });
        assert.deepEqual(discount[1], { net: 5, gross: 5.35 });
    });

    it("spreads a fixed amount by the share of each line, to the cent", function () {
        const discount = allocateDiscount(
            [{ net: 10, rate: 19, eligible: true }, { net: 10, rate: 19, eligible: true }, { net: 10, rate: 19, eligible: true }],
            voucher("fixed", 10)
        );
        assert.equal(sum(discount.map(item => item?.gross)), 10);
        assert.deepEqual(discount.map(item => item?.gross), [3.33, 3.33, 3.34]);
    });

    it("takes no more than the lines are worth", function () {
        const discount = allocateDiscount([{ net: 10, rate: 19, eligible: true }], voucher("fixed", 50));
        assert.deepEqual(discount[0], { net: 10, gross: 11.9 });
        const free = allocateDiscount(
            [{ net: 9.99, rate: 7, eligible: true }, { net: 4.2, rate: 19, eligible: true }],
            voucher("free", null)
        );
        assert.deepEqual(free.map(item => item?.net), [9.99, 4.2]);
    });

    it("leaves the lines out a voucher is not meant for", function () {
        const discount = allocateDiscount(
            [{ net: 100, rate: 19, eligible: false }, { net: 20, rate: 19, eligible: true }],
            voucher("percentage", 50)
        );
        assert.equal(discount[0], null);
        assert.deepEqual(discount[1], { net: 10, gross: 11.9 });
    });

    it("gives nothing for a voucher that takes nothing, or no line it applies to", function () {
        assert.deepEqual(allocateDiscount([{ net: 10, rate: 19, eligible: true }], voucher("percentage", 0)), [null]);
        assert.deepEqual(allocateDiscount([{ net: 10, rate: 19, eligible: false }], voucher("free", null)), [null]);
        assert.deepEqual(allocateDiscount([], voucher("free", null)), []);
    });
});

describe("discount getDiscountedTotal", function () {
    it("gives the totals before and after the discount", function () {
        const result = getDiscountedTotal([
            { net: 100, rate: 19, discount_net: 10 },
            { net: 50, rate: 7, discount_net: 5 }
        ]);
        assert.deepEqual(result.subtotal, { net: 150, gross: 172.5 });
        assert.deepEqual(result.total, { net: 135, gross: 155.25 });
        assert.deepEqual(result.discount, { net: 15, gross: 17.25 });
    });

    it("has no discount without one", function () {
        const result = getDiscountedTotal([{ net: 9.99, rate: 19 }]);
        assert.equal(result.discount, null);
        assert.deepEqual(result.total, result.subtotal);
        assert.equal(result.total.gross, toGross(9.99, 19));
    });
});

describe("order getOrderTotal", function () {
    /** a line of an order as `getSnapshotFromArticle` makes it */
    function snapshot(net: number, rate: number, amount: number, discountNet?: number): any {
        return {
            amount,
            tax_rate: rate,
            total: { net: { price_sales: net, price_cost: 0 } },
            ...(discountNet ? { discount: { net: discountNet } } : {})
        };
    }

    it("takes the tax of each rate after the discount", function () {
        const total = getOrderTotal([snapshot(100, 19, 2, 10), snapshot(50, 7, 1, 5)]);
        assert.equal(total.amount, 3);
        assert.equal(total.net.price_sales, 135);
        assert.equal(total.gross.price_sales, 155.25);
        assert.deepEqual(total.tax, [{ rate: 7, total: 3.15 }, { rate: 19, total: 17.1 }]);
        assert.equal(total.subtotal.gross.price_sales, 172.5);
        assert.deepEqual(total.discount, { net: 15, gross: 17.25 });
    });

    it("is the sum of the lines without a voucher", function () {
        const total = getOrderTotal([snapshot(19.99, 7, 1), snapshot(4.2, 19, 1)]);
        assert.equal(total.net.price_sales, 24.19);
        assert.equal(total.gross.price_sales, 26.39);
        assert.equal(total.discount, null);
    });
});

describe("order padReferenceNumber", function () {
    it("fills the number up with zeros to the digits", function () {
        assert.equal(padReferenceNumber(42, 5), "00042");
        assert.equal(padReferenceNumber(1, 3), "001");
    });

    it("keeps a number longer than the digits, and pads nothing with 0 digits", function () {
        assert.equal(padReferenceNumber(123456, 4), "123456");
        assert.equal(padReferenceNumber(7, 0), "7");
    });

    it("takes digits as the setting may store them", function () {
        assert.equal(padReferenceNumber(7, "3"), "007");
        assert.equal(padReferenceNumber(7, null), "7");
        assert.equal(padReferenceNumber(7, 99), "7".padStart(20, "0"));
    });
});

describe("order hasNumberVariable", function () {
    it("finds the number wherever the pattern places it", function () {
        assert.equal(hasNumberVariable("{{number}}"), true);
        assert.equal(hasNumberVariable("{{year}}-{{ number }}-DE"), true);
        assert.equal(hasNumberVariable("{{#if number}}{{number}}{{/if}}"), true);
    });

    it("is false for a pattern without it - the number is put at the end", function () {
        assert.equal(hasNumberVariable("SHOP-{{year}}-"), false);
        assert.equal(hasNumberVariable("number-"), false);
        assert.equal(hasNumberVariable("{{numbers}}"), false);
        assert.equal(hasNumberVariable(""), false);
    });
});

describe("order getReferenceVariables", function () {
    it("gives the parts of the date, padded with zeros", function () {
        assert.deepEqual(getReferenceVariables(new Date("2026-03-07T12:00:00Z"), "UTC"), {
            year: "2026",
            year_short: "26",
            month: "03",
            day: "07",
            quarter: "1",
            week: "10",
            week_year: "2026"
        });
        assert.equal(getReferenceVariables(new Date("2026-11-30T12:00:00Z"), "UTC").quarter, "4");
    });

    it("takes the date in the time zone of the instance", function () {
        // 23:30 UTC on new year's eve is already the next year in Berlin
        const date = new Date("2026-12-31T23:30:00Z");
        assert.equal(getReferenceVariables(date, "UTC").year, "2026");
        assert.equal(getReferenceVariables(date, "Europe/Berlin").year, "2027");
        assert.equal(getReferenceVariables(date, "Europe/Berlin").month, "01");
        // a time zone the runtime does not know falls back to UTC
        assert.equal(getReferenceVariables(date, "Nowhere/Nothing").year, "2026");
    });

    it("gives the calendar week after ISO 8601, with its own year around new year", function () {
        // friday, 1 january 2027 belongs to week 53 of 2026
        const newYear = getReferenceVariables(new Date("2027-01-01T12:00:00Z"), "UTC");
        assert.equal(newYear.week, "53");
        assert.equal(newYear.week_year, "2026");
        assert.equal(newYear.year, "2027");
        // monday, 29 december 2025 belongs to week 1 of 2026
        const endOfYear = getReferenceVariables(new Date("2025-12-29T12:00:00Z"), "UTC");
        assert.equal(endOfYear.week, "01");
        assert.equal(endOfYear.week_year, "2026");
    });
});

describe("order getReferencePeriod", function () {
    const variables = getReferenceVariables(new Date("2026-12-05T12:00:00Z"), "UTC");

    it("is the year or the month the number counts in", function () {
        assert.equal(getReferencePeriod("year", variables), "2026");
        assert.equal(getReferencePeriod("month", variables), "2026-12");
    });

    it("is null for a number that never starts again, or a setting from before reset", function () {
        assert.equal(getReferencePeriod("never", variables), null);
        assert.equal(getReferencePeriod(undefined, variables), null);
    });
});

describe("order renderReferenceNumber", function () {
    it("puts the number at the end of a pattern without variables", async function () {
        const variables = getReferenceVariables(new Date("2026-12-05T12:00:00Z"), "UTC");
        assert.equal(await renderReferenceNumber("SHOP-", 42, 5, variables), "SHOP-00042");
        assert.equal(await renderReferenceNumber("", 42, 5, variables), "00042");
        assert.equal(await renderReferenceNumber(null, 7, 0, variables), "7");
    });
});

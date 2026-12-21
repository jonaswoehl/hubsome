/**
 * the lines and totals of a cart - see database/cart/shared.ts (`sortByAmount` groups the articles into lines,
 * `calculateTotal` adds them up). `extend` reads the database and is left to the integration tests.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { calculateTotal, getItemAmount, sortByAmount } from "../scripts/database/cart/shared.js";

/** a line of a cart as `sortByAmount` makes it - `net` is the net price of the whole line */
function line(net: number, rate: number, amount = 1, cost = 0): any {
    return {
        amount,
        tax_rate: { rate },
        total: { net: { price_sales: net, price_cost: cost, marge: net - cost }, gross: { price_sales: 0 } }
    };
}

/** an article of a cart as it comes from the database - with the snapshot of the moment it was added */
function article(uuid: string, price: number, rate: number, snapshot?: Record<string, unknown>, cost = 0): any {
    return { uuid, price_sales: price, price_cost: cost, tax_rate: { rate }, snapshot };
}

describe("cart calculateTotal", function () {
    it("adds up the net prices and the units of the lines", function () {
        const total = calculateTotal([line(20, 19, 2, 8), line(5, 7, 1, 2)]);
        assert.equal(total.amount, 3);
        assert.equal(total.net.price_sales, 25);
        assert.equal(total.net.price_cost, 10);
    });

    it("adds the tax of each line by its own rate", function () {
        // 100 * 1.19 + 50 * 1.07 + 10 * 1
        assert.equal(calculateTotal([line(100, 19), line(50, 7), line(10, 0)]).gross.price_sales, 182.5);
        assert.equal(calculateTotal([line(9.99, 19)]).gross.price_sales, 11.89);
        assert.equal(calculateTotal([line(19.99, 7), line(4.2, 19)]).gross.price_sales, 26.39);
    });

    it("rounds the gross total once, not each line", function () {
        // three lines of 0.0119 gross: 0.0357 in total, where rounded lines would make 0.03
        assert.equal(calculateTotal([line(0.01, 19), line(0.01, 19), line(0.01, 19)]).gross.price_sales, 0.04);
        // 100 lines of 0.10 net at 19 % - 11.899999999999975 before rounding
        const many = Array.from({ length: 100 }, () => line(0.1, 19));
        assert.equal(calculateTotal(many).gross.price_sales, 11.9);
        assert.equal(calculateTotal(many).amount, 100);
    });

    it("rounds the net total to cents as well", function () {
        const many = Array.from({ length: 100 }, () => line(0.1, 19, 1, 0.1));
        assert.equal(calculateTotal(many).net.price_sales, 10);
        assert.equal(calculateTotal(many).net.price_cost, 10);
        assert.equal(calculateTotal([line(0.1, 0), line(0.2, 0)]).net.price_sales, 0.3);
    });

    it("gives the marge of the cart as an amount, like the one of a line", function () {
        const total = calculateTotal([line(98, 19, 3, 37)]);
        assert.equal(total.net.marge, 61);
    });

    it("an empty cart has nothing to pay", function () {
        assert.deepEqual(calculateTotal([]), {
            amount: 0,
            net: { price_sales: 0, price_cost: 0, marge: 0 },
            gross: { price_sales: 0 },
            subtotal: { net: { price_sales: 0 }, gross: { price_sales: 0 } },
            discount: null
        });
        assert.deepEqual(calculateTotal(null as any), {
            amount: 0,
            net: { price_sales: 0, price_cost: 0, marge: 0 },
            gross: { price_sales: 0 },
            subtotal: { net: { price_sales: 0 }, gross: { price_sales: 0 } },
            discount: null
        });
    });
});

describe("cart getItemAmount", function () {
    it("adds up the units of the lines", function () {
        assert.equal(getItemAmount([line(1, 0, 2), line(1, 0, 5), line(1, 0, 1)]), 8);
        assert.equal(getItemAmount([]), 0);
    });
});

describe("cart sortByAmount", function () {
    it("has no lines without articles", function () {
        assert.equal(sortByAmount([]), null);
        assert.equal(sortByAmount(null as any), null);
        assert.equal(sortByAmount("article" as any), null);
    });

    it("groups the same article into one line and counts its units", function () {
        const result = sortByAmount([article("a", 10, 19), article("b", 5, 7), article("a", 10, 19)])!;
        assert.equal(result.length, 2);
        assert.deepEqual(result.map((item) => [item.uuid, item.amount]), [["a", 2], ["b", 1]]);
        assert.equal(result[0]!.total.net.price_sales, 20);
        assert.equal(result[0]!.total.gross.price_sales, 23.8);
        assert.equal(result[1]!.total.net.price_sales, 5);
        assert.equal(result[1]!.total.gross.price_sales, 5.35);
    });

    it("takes the units, comment and price from the snapshot", function () {
        const result = sortByAmount([
            article("a", 10, 19, { amount: 2, comment: "red", price_sales: 8 }),
            article("a", 10, 19, { amount: 3, comment: "red", price_sales: 8 })
        ])!;
        assert.equal(result.length, 1);
        assert.equal(result[0]!.amount, 5);
        assert.equal(result[0]!.comment, "red");
        assert.equal(result[0]!.price_sales, 8);
        assert.equal(result[0]!.total.net.price_sales, 40);
        assert.equal(result[0]!.total.gross.price_sales, 47.6);
    });

    it("keeps lines of another comment or price apart", function () {
        const result = sortByAmount([
            article("a", 10, 19, { amount: 1, comment: "red", price_sales: 10 }),
            article("a", 10, 19, { amount: 1, comment: "blue", price_sales: 10 }),
            article("a", 10, 19, { amount: 1, comment: "red", price_sales: 9 })
        ])!;
        assert.deepEqual(result.map((item) => [item.comment, item.price_sales]), [["red", 10], ["blue", 10], ["red", 9]]);
    });

    it("works out the net cost and marge of a line", function () {
        const result = sortByAmount([article("a", 10, 19, { amount: 4 }, 6)])!;
        assert.equal(result[0]!.total.net.price_cost, 24);
        assert.equal(result[0]!.total.net.marge, 16);
    });

    it("the gross price of a line covers all its units", function () {
        const result = sortByAmount([article("a", 10, 19, { amount: 3 })])!;
        assert.equal(result[0]!.total.net.price_sales, 30);
        assert.equal(result[0]!.total.gross.price_sales, 35.7);
    });

    it("its lines add up to the total of the cart", function () {
        const result = sortByAmount([
            article("a", 12.5, 19),
            article("b", 3.99, 7, { amount: 2 }),
            article("a", 12.5, 19),
            article("c", 100, 0)
        ])!;
        const total = calculateTotal(result);
        assert.equal(total.amount, 5);
        assert.equal(total.net.price_sales, 132.98);
        // 25 * 1.19 + 7.98 * 1.07 + 100
        assert.equal(total.gross.price_sales, 138.29);
    });
});

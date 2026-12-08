/**
 * the state of the stock of an article as frontends read it (see shared/stock.ts and hook/article/stock/).
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { getState } from "../scripts/shared/stock.js";

describe("stock state", function () {
    it("an article without a kept stock can be bought without a limit, whatever its stock", function () {
        assert.deepEqual(getState({ stock: 0, stock_managed: false, sold_out_manual: false, published: true }), {
            sold_out: false,
            purchasable: true,
            stock_available: null
        });
    });

    it("an article with a kept stock is sold out below one", function () {
        assert.deepEqual(getState({ stock: 0.5, stock_managed: true, sold_out_manual: false, published: true }), {
            sold_out: true,
            purchasable: false,
            stock_available: 0
        });
        assert.equal(getState({ stock: -3, stock_managed: true, published: true }).stock_available, 0);
    });

    it("an article with a kept stock tells how many are left", function () {
        assert.deepEqual(getState({ stock: "3.00", stock_managed: true, sold_out_manual: false, published: true }), {
            sold_out: false,
            purchasable: true,
            stock_available: 3
        });
    });

    it("an article sold out by hand can not be bought, whatever its stock", function () {
        assert.equal(getState({ stock: 10, stock_managed: true, sold_out_manual: true, published: true }).sold_out, true);
        assert.equal(getState({ stock: 0, stock_managed: false, sold_out_manual: true, published: true }).purchasable, false);
    });

    it("an article that is not published can not be bought, but is not sold out", function () {
        assert.deepEqual(getState({ stock: 5, stock_managed: true, sold_out_manual: false, published: false }), {
            sold_out: false,
            purchasable: false,
            stock_available: 5
        });
    });
});

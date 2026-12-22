/** orders and their stock, vouchers and invoices on a real database - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { API } from "@src/types/index.js";
import { boot, connection, core, createArticle, createCart, createKey, createPaymentMethod, disconnect, getArticle, getOrder, hook, reason, restoreConsole } from "./support.js";

// loaded after support.js checked the database of the run
const { destroySession, register } = await import("../../scripts/session/registry.js");

let key: API;

before(async function () {
    await boot();
    key = await createKey();
});

after(async function () {
    restoreConsole();
    await disconnect();
    process.exitCode ??= 0;
    setImmediate(() => process.exit());
});

const order = (cart: string, more: Record<string, unknown> = {}) => hook["order/create-from-cart"](cart, {
    resource: "api",
    resource_uuid: key.uuid,
    status: "pending",
    source: "api",
    ...more
} as never);

describe("order/create-from-cart", function () {
    it("takes the stock, empties the cart and gives the stock back when it is cancelled - once", async function () {
        const article = await createArticle({ price: 10, stock: 5 });
        const cart = await createCart(key, [{ uuid: article.uuid, amount: 3 }]);
        const created = await order(cart);
        assert.equal(getArticle(article.uuid).stock, 2);
        assert.equal((await connection.query("SELECT 1 FROM cart WHERE uuid = $1", [cart])).rowCount, 0);
        await hook["order/cancel"](created.uuid);
        await hook["order/cancel"](created.uuid);
        assert.equal(getArticle(article.uuid).stock, 5);
        assert.equal(getOrder(created.uuid).status, "cancelled");
    });

    it("sells the last one once, when two buyers order at the same time", async function () {
        const article = await createArticle({ price: 10, stock: 1 });
        const carts = await Promise.all([1, 2].map(() => createCart(key, [{ uuid: article.uuid, amount: 1 }])));
        const result = await Promise.allSettled(carts.map(cart => order(cart)));
        assert.deepEqual(result.map(item => item.status).sort(), ["fulfilled", "rejected"]);
        assert.equal(getArticle(article.uuid).stock, 0);
    });

    it("takes nothing when one of the articles is short", async function () {
        const plenty = await createArticle({ price: 1, stock: 10 });
        const short = await createArticle({ price: 1, stock: 2 });
        const cart = await createCart(key, [{ uuid: plenty.uuid, amount: 2 }, { uuid: short.uuid, amount: 2 }]);
        await connection.query("UPDATE article SET stock = 1 WHERE uuid = $1", [short.uuid]);
        assert.equal(await reason(() => order(cart)), "insufficient_stock");
        assert.equal(getArticle(plenty.uuid).stock, 10);
        assert.equal((await connection.query("SELECT 1 FROM cart WHERE uuid = $1", [cart])).rowCount, 1);
    });

    it("sells beyond the stock when it is paid already, and marks the order", async function () {
        const article = await createArticle({ price: 10, stock: 1 });
        const cart = await createCart(key, [{ uuid: article.uuid, amount: 1 }]);
        await connection.query("UPDATE article SET stock = 0 WHERE uuid = $1", [article.uuid]);
        const created = await hook["order/create-from-cart"](cart, { resource: "api", resource_uuid: key.uuid, status: "confirmed", source: "api" } as never, { stock: "oversell" });
        assert.equal(created.stock_oversold, true);
    });

    it("gives every order a number of its own, also many at the same time", async function () {
        const article = await createArticle({ price: 1 });
        const carts = [];
        for (let index = 0; index < 5; index++) {
            carts.push(await createCart(key, [{ uuid: article.uuid, amount: 1 }]));
        }
        const number = (await Promise.all(carts.map(cart => order(cart)))).map(item => item.reference_number);
        assert.equal(new Set(number).size, 5);
    });
});

describe("the numbers with a reset", function () {
    it("start at 1 again in a new year, and go on within it", async function () {
        const { takeReferenceNumber } = await import("../../scripts/database/setting/core/order.js");
        await hook["setting/core/update-order"]({ reference: { pattern: "T{{year}}-{{number}}", next: 41, digits: 3, reset: "year" }, mail: { customer: false, notify: null } }, "setup");
        const now = new Date();
        const next = new Date(Date.UTC(now.getUTCFullYear() + 1, 0, 15, 12));
        const year = Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Berlin", year: "numeric" }).format(now));
        assert.deepEqual(
            [await takeReferenceNumber(now), await takeReferenceNumber(now), await takeReferenceNumber(next), await takeReferenceNumber(next)],
            [`T${year}-041`, `T${year}-042`, `T${year + 1}-001`, `T${year + 1}-002`]
        );
    });
});

describe("invoices", function () {
    it("are made once per order, without gaps, and taken back by a cancellation", async function () {
        const setting = core.cache.core.get("setting").core.invoice;
        // a business of its own writes the invoices, not the one of the brand
        const seller = await hook["business/create"]({ name: "Shop GmbH", street: "Weg", postal_code: "1", city: "Bonn", tax_number: "1/2", created_by: "setup" });
        await hook["setting/core/update-invoice"]({
            ...setting,
            automatic: true,
            reference: { pattern: "R{{number}}", next: 1, digits: 2, reset: "never" },
            business: { uuid: seller!.uuid }
        }, "setup");
        const article = await createArticle({ price: 10 });
        const prePayment = await createPaymentMethod("pre_payment");
        const open = await order(await createCart(key, [{ uuid: article.uuid, amount: 1 }]), { payment_method_uuid: prePayment.uuid });
        assert.equal(open.invoice, null);
        const refused = await Promise.all([1, 2, 3].map(() => reason(() => hook["order/invoice/create"](open.uuid))));
        assert.deepEqual(refused.sort(), ["invoice_exists", "invoice_exists", null].sort());
        // paid by invoice: with the order
        const byInvoice = await order(await createCart(key, [{ uuid: article.uuid, amount: 1 }]), { payment_method_uuid: (await createPaymentMethod("invoice")).uuid });
        assert.equal(byInvoice.invoice?.length, 1);
        await hook["order/cancel"](open.uuid);
        assert.deepEqual(getOrder(open.uuid).invoice?.map(item => item.type), ["invoice", "cancellation"]);
        const { rows } = await connection.query<{ reference_number: string }>("SELECT reference_number FROM invoice ORDER BY id");
        assert.deepEqual(rows.map(item => item.reference_number), ["R01", "R02", "R03"]);
        const written = await connection.query<{ data: { seller: { name: string; tax_number: string } } }>("SELECT data FROM invoice ORDER BY id LIMIT 1");
        assert.deepEqual([written.rows[0]?.data.seller.name, written.rows[0]?.data.seller.tax_number], ["Shop GmbH", "1/2"]);
        // the columns say what `data` says - a cancellation with negative amounts
        const column = await connection.query("SELECT type, data, date, due_date, paid, currency, total_net, total_gross, buyer_name, buyer_email FROM invoice ORDER BY id");
        for (const row of column.rows) {
            assert.deepEqual(
                [row.date, row.due_date, row.paid, row.currency, row.total_net, row.total_gross, row.buyer_name, row.buyer_email],
                [row.data.date, row.data.due_date, row.data.paid, row.data.currency, row.data.total.net, row.data.total.gross, row.data.buyer.name, row.data.buyer.email]
            );
            assert.match(row.date, /^\d{4}-\d{2}-\d{2}$/);
        }
        assert.equal(column.rows.find(row => row.type === "cancellation")?.total_gross, -column.rows[0]!.total_gross);
        // a business that is deleted writes no invoices anymore - the business of the brand does again
        await hook["business/delete"](seller!.uuid);
        assert.equal(core.cache.core.get("setting").core.invoice.business.uuid, null);
    });
});

describe("POST /api/order", function () {
    it("takes the prices of the shop and the address for the shipment", async function () {
        const article = await createArticle({ price: 100, rate: 7, stock: 3 });
        const created = await hook["api/route/order/create"](key, { article: [{ uuid: article.uuid, amount: 2 }], invoice_name: "Kim", invoice_street: "Weg", invoice_city: "Bonn", invoice_postal_code: "1", invoice_country: "DE" });
        assert.equal(created.total.gross.price_sales, 214);
        assert.equal(created.shipment_name, "Kim");
        assert.equal(created.source, "api");
        assert.equal(getArticle(article.uuid).stock, 1);
    });

    it("works while the key has a session open, as over http", async function () {
        const article = await createArticle({ price: 5, stock: 2 });
        // a request of the key registers its express session for the key and caches, under the uuid of the key, a
        // context with only `issuer.api` - see routes/api/index.ts
        const sessionId = `api-session-${key.uuid}`;
        register(sessionId, "api", key.uuid);
        core.cache.session.set(key.uuid, { session: { issuer: { api: { resource: "api", uuid: key.uuid } } } }, "api");
        try {
            const created = await hook["api/route/order/create"](key, { article: [{ uuid: article.uuid }] });
            assert.equal(created.source, "api");
            assert.equal(getArticle(article.uuid).stock, 1);
        } finally {
            core.cache.session.clearBySession(key.uuid, "api");
            await destroySession(sessionId);
        }
    });

    it("leaves no cart behind when it fails", async function () {
        const article = await createArticle({ price: 1, stock: 1 });
        const count = async () => (await connection.query("SELECT 1 FROM cart")).rowCount;
        const before = await count();
        assert.equal(await reason(() => hook["api/route/order/create"](key, { article: [{ uuid: article.uuid, amount: 2 }] })), "insufficient_stock");
        assert.equal(await reason(() => hook["api/route/order/create"](key, { article: [{ uuid: article.uuid }], voucher_code: "NOPE" })), "voucher_not_found");
        assert.equal(await count(), before);
    });
});

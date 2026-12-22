/**
 * what an invoice says (scripts/invoice/data.ts), when it is made on its own (scripts/invoice/automatic.ts), what
 * an order through the api takes (hook/api/route/order/create.ts) and how the numbers of orders and invoices start in a
 * new year (database/setting/core/reference.ts). run with `npm test` after a build
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

// the hooks only load after the core (circular imports)
import "../scripts/core/index.js";
import type { Business, Country, Order, Setting } from "@src/types/index.js";
import { buildCancellation, buildInvoice, getSellerMissing, getSellerUuid, isOrderPaid, toDay } from "../scripts/invoice/data.js";
import { getOpenInvoice, isInvoiceDue } from "../scripts/invoice/automatic.js";
import { getOrderTotal } from "../scripts/database/order/shared.js";
import { Init } from "../scripts/database/setting/core/invoice.js";
import { getNextToSave, getReferenceCurrent, getReferenceVariables } from "../scripts/database/setting/core/reference.js";
import { toOrderInput } from "../scripts/hook/api/route/order/create.js";
import { StatusError } from "../scripts/shared/status.js";

const country = [{ uuid: "c-de", name: "Germany" }] as Country[];

/** the business of the brand, which writes the invoices unless the settings name another */
const business = { uuid: "b-shop", name: "Shop", street: "Weg", postal_code: "1", city: "Bonn", country_uuid: "c-de", tax_number: "12/3" } as Business;

function setting(more: Record<string, unknown> = {}, brand: string | null = business.uuid): Setting["core"] {
    return {
        brand: { business: { uuid: brand } },
        invoice: { ...new Init(), ...more }
    } as unknown as Setting["core"];
}

function line(name: string, amount: number, price: number, rate: number, discount?: number) {
    return { snapshot: { name, amount, price_sales: price, tax_rate: rate, currency: "eur", reference_number: null, comment: null, total: { net: { price_sales: amount * price } }, ...(discount ? { discount: { net: discount } } : {}) } };
}

function order(article: ReturnType<typeof line>[], more: Record<string, unknown> = {}): Order {
    return {
        uuid: "o1",
        reference_number: "00001",
        status: "pending",
        created_at: new Date("2026-12-31T23:30:00Z"),
        invoice_name: "Erika",
        invoice_country_uuid: "c-de",
        article,
        total: getOrderTotal(article.map(item => item.snapshot) as never),
        payment: null,
        payment_method: null,
        invoice: null,
        ...more
    } as unknown as Order;
}

const option = { countries: country, businesses: [business], locale: "de", date: new Date("2026-12-20T10:00:00Z"), timeZone: "Europe/Berlin" };

describe("buildInvoice", function () {
    it("adds net and tax up to the gross the buyer pays, whatever is rounded", function () {
        // three lines whose tax ends in fractions of a cent
        const { total } = buildInvoice(order([line("a", 3, 0.333, 19), line("b", 7, 1.115, 19), line("c", 1, 9.995, 7)]), setting(), option);
        const sum = total.net + total.tax.reduce((all, item) => all + item.total, 0);
        assert.equal(Math.round(sum * 100), Math.round(total.gross * 100));
        assert.deepEqual(total.tax.map(item => item.rate), [19, 7]);
    });

    it("shows the voucher and the net before it", function () {
        const { total, line: lines } = buildInvoice(order([line("a", 1, 100, 19, 10)]), setting(), option);
        assert.deepEqual([total.subtotal, total.discount, total.net, total.gross], [100, 10, 90, 107.1]);
        assert.equal(lines[0]?.discount, 10);
    });

    it("dates by the time zone of the instance and is due after the days of the settings", function () {
        const data = buildInvoice(order([line("a", 1, 1, 19)]), setting({ due_days: 14 }), option);
        assert.deepEqual([data.date, data.due_date, data.order.date], ["2026-12-20", "2027-01-03", "2027-01-01"]);
        assert.equal(toDay(new Date("2026-12-31T23:30:00Z"), "UTC"), "2026-12-31");
    });

    it("has no due date once it is paid, or without days", function () {
        assert.equal(buildInvoice(order([line("a", 1, 1, 19)], { status: "confirmed" }), setting(), option).due_date, null);
        assert.equal(buildInvoice(order([line("a", 1, 1, 19)]), setting({ due_days: null }), option).due_date, null);
    });

    it("is refused without what the law asks of the business that writes it", function () {
        const incomplete = { ...option, businesses: [{ ...business, tax_number: null, city: null } as unknown as Business] };
        assert.throws(() => buildInvoice(order([line("a", 1, 1, 19)]), setting(), incomplete),
            (error: unknown) => error instanceof StatusError && error.reason === "invoice_seller_missing" && /city, tax_number/.test(error.message));
        assert.deepEqual(getSellerMissing({ name: "x", street: "x", postal_code: "x", city: "x", vat_id: "DE1" } as never), []);
    });

    it("is refused without a business that writes it", function () {
        assert.throws(() => buildInvoice(order([line("a", 1, 1, 19)]), setting({}, null), option),
            (error: unknown) => error instanceof StatusError && error.reason === "invoice_seller_missing"
                && (error.data as { missing: string[] }).missing.includes("business"));
        // a business the settings name that is not there
        assert.throws(() => buildInvoice(order([line("a", 1, 1, 19)]), setting({ business: { uuid: "b-gone" } }), option),
            (error: unknown) => error instanceof StatusError && error.reason === "invoice_seller_missing");
    });

    it("is written by the business of the brand, or by the one of the settings", function () {
        const subsidiary = { ...business, uuid: "b-sub", name: "Shop GmbH", street: "Markt", postal_code: "2", city: "Köln", tax_number: null, vat_id: "DE123", bank_iban: "DE02" } as Business;
        const both = { ...option, businesses: [business, subsidiary] };
        const seller = (core: Setting["core"]) => buildInvoice(order([line("a", 1, 1, 19)]), core, both).seller;
        assert.deepEqual([seller(setting())].map(item => [item.name, item.street, item.city, item.country, item.tax_number]), [["Shop", "Weg", "Bonn", "Germany", "12/3"]]);
        assert.deepEqual([seller(setting({ business: { uuid: "b-sub" } }))].map(item => [item.name, item.city, item.tax_number, item.vat_id, item.bank_iban]), [["Shop GmbH", "Köln", null, "DE123", "DE02"]]);
        assert.equal(getSellerUuid(setting({ business: { uuid: null } })), "b-shop");
    });
});

describe("buildCancellation", function () {
    it("takes every amount back and names the invoice", function () {
        const data = buildInvoice(order([line("a", 2, 10, 19, 5), line("b", 1, 0, 7)]), setting(), option);
        const cancellation = buildCancellation({ reference_number: "2026-1", data }, { date: new Date("2027-02-01T12:00:00Z") });
        assert.equal(cancellation.total.gross, -data.total.gross);
        assert.equal(cancellation.line[0]?.amount, -2);
        // no -0
        assert.ok(Object.is(cancellation.line[1]?.total, 0));
        assert.deepEqual([cancellation.cancelled, cancellation.date], [{ reference_number: "2026-1", date: "2026-12-20" }, "2027-02-01"]);
    });
});

describe("when an invoice is made on its own", function () {
    const all = [line("a", 1, 1, 19)];
    it("waits for the payment, but not for an order paid by invoice", function () {
        assert.equal(isInvoiceDue(order(all)), false);
        assert.equal(isInvoiceDue(order(all, { status: "confirmed" })), true);
        assert.equal(isInvoiceDue(order(all, { payment_method: { type: "invoice" } })), true);
        assert.equal(isInvoiceDue(order(all, { status: "cancelled", payment_method: { type: "invoice" } })), false);
    });

    it("does not take an order by invoice as paid because it was shipped", function () {
        assert.equal(isOrderPaid(order(all, { status: "shipped", payment_method: { type: "invoice" } })), false);
        assert.equal(isOrderPaid(order(all, { status: "shipped", payment_method: { type: "pre_payment" } })), true);
    });

    it("is made once, and again after it was cancelled", function () {
        const invoice = { uuid: "i1", type: "invoice", invoice_uuid: null };
        assert.equal(isInvoiceDue(order(all, { status: "confirmed", invoice: [invoice] })), false);
        const cancelled = order(all, { status: "confirmed", invoice: [invoice, { uuid: "i2", type: "cancellation", invoice_uuid: "i1" }] });
        assert.equal(getOpenInvoice(cancelled), null);
        assert.equal(isInvoiceDue(cancelled), true);
    });
});

describe("toOrderInput", function () {
    const reason = (body: unknown) => {
        try {
            toOrderInput(body);
            return null;
        } catch (error) {
            return error instanceof StatusError ? [error.code, error.reason] : error;
        }
    };
    it("takes items, by default one of each and pending", function () {
        const { line: lines, order: data } = toOrderInput({ article: [{ uuid: "a" }, { uuid: "b", amount: 3, comment: "blue" }], email: " x@example.com " });
        assert.deepEqual(lines, [{ uuid: "a", amount: 1 }, { uuid: "b", amount: 3, comment: "blue" }]);
        assert.deepEqual([data.status, data.email], ["pending", "x@example.com"]);
    });

    it("names what does not fit with a 422", function () {
        assert.deepEqual(reason(null), [422, "invalid_body"]);
        assert.deepEqual(reason({ article: [] }), [422, "article_missing"]);
        assert.deepEqual(reason({ article: [{ uuid: "a", amount: 1.5 }] }), [422, "article_invalid"]);
        // the price is the one of the article
        assert.deepEqual(reason({ article: [{ uuid: "a", price_sales: 0.01 }] }), [422, "article_invalid"]);
        assert.deepEqual(reason({ article: [{ uuid: "a" }], total: 1 }), [422, "field_unknown"]);
        assert.deepEqual(reason({ article: [{ uuid: "a" }], status: "shipped" }), [422, "invalid_body"]);
        assert.deepEqual(reason({ article: [{ uuid: "a" }], email: "x" }), [422, "invalid_email"]);
    });
});

describe("the numbers in a new year", function () {
    const variables = getReferenceVariables(new Date("2027-01-05T12:00:00Z"), "UTC");
    const shown = { pattern: "{{year}}-{{number}}", next: 57, digits: 5, reset: "year" as const, period: "2026" };
    it("start at 1 again - a counter of the old year is not carried on by a save", function () {
        assert.deepEqual([getReferenceCurrent(shown, variables).next, getReferenceCurrent(shown, variables).period], [1, "2027"]);
        assert.equal(getNextToSave(57, shown, variables), 1);
    });
    it("keep a number typed in, and the counter of the current year", function () {
        assert.equal(getNextToSave(80, shown, variables), 80);
        assert.equal(getNextToSave(57, { ...shown, period: "2027" }, variables), 57);
        assert.equal(getNextToSave(57, { ...shown, reset: "never" as const, period: null }, variables), 57);
    });
});

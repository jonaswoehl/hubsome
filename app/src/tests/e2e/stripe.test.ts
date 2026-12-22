/** the webhook of Stripe and the stock of an open checkout, with a stand-in for the api of Stripe - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

import type { API, Order, PaymentMethod } from "@src/types/index.js";
import { boot, connection, createArticle, createCart, createKey, createPaymentMethod, disconnect, get, getArticle, hook, reason, restoreConsole } from "./support.js";

type Session = { id: string; url: string; status: "open" | "expired" | "complete"; cart: string | null };

const webhookSecret = "whsec_test";
const session = new Map<string, Session>();
let key: API;
let method: PaymentMethod;

before(async function () {
    const real = globalThis.fetch;
    globalThis.fetch = async function (input, init) {
        const url = String(input);
        if (!url.startsWith("https://api.stripe.com/v1/checkout/sessions")) {
            return await real(input, init);
        }
        const [, id, expire] = /sessions\/([^/]+)(\/expire)?$/.exec(url) ?? [];
        const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
        if (!id) {
            const created: Session = { id: `cs_test_${crypto.randomBytes(8).toString("hex")}`, url: "https://pay.example.com", status: "open", cart: new URLSearchParams(String(init?.body)).get("metadata[hubsome_cart]") };
            session.set(created.id, created);
            return answer(created);
        }
        const found = session.get(id)!;
        if (expire && found.status !== "open") {
            return answer({ error: { message: "not open" } }, 400);
        }
        if (expire) {
            found.status = "expired";
        }
        return answer(found);
    };
    await boot();
    key = await createKey();
    const created = await createPaymentMethod("stripe");
    await hook["payment_method/update"]({ ...created, config: { publishable_key: "pk_test_1234567890abcdef", secret_key: "sk_test_1234567890abcdef", webhook_secret: webhookSecret, currency: "eur" }, updated_by: "setup" } as never);
    method = get<PaymentMethod>("payment_method").find(item => item.uuid === created.uuid)!;
});

after(async function () {
    restoreConsole();
    await disconnect();
    setImmediate(() => process.exit());
});

const checkout = async (cart: string) => session.get((await hook["payment_method/stripe/create-checkout"](cart, { payment_method_uuid: method.uuid, success_url: "https://x/s", cancel_url: "https://x/c" })).id)!;

async function send(type: string, object: Record<string, unknown>, option: { secret?: string; time?: number } = {}): Promise<string[]> {
    const body = JSON.stringify({ id: "evt", type, created: 1, livemode: false, data: { object } });
    const time = option.time ?? Math.floor(Date.now() / 1000);
    const signature = crypto.createHmac("sha256", option.secret ?? webhookSecret).update(`${time}.${body}`).digest("hex");
    return (await hook["subscription/handle-webhook"](method.uuid, { headers: { "stripe-signature": `t=${time},v1=${signature}` }, body: Buffer.from(body) })).result;
}

const paid = (item: Session, payment: string) => ({
    id: item.id,
    mode: "payment",
    payment_status: "paid",
    metadata: { hubsome_cart: item.cart },
    amount_total: 1190,
    payment_intent: payment,
    customer_details: { email: "buyer@example.com", name: "Buyer", address: { line1: "Weg 1", city: "Bonn", postal_code: "1", country: "DE" } }
});

const stockOf = (uuid: string) => getArticle(uuid).stock;
/**
 * the order that waits for the payment of a checkout
 */
async function pendingOf(checkoutId: string): Promise<Order | undefined> {
    const { rows } = await connection.query<{ order_uuid: string }>("SELECT order_uuid FROM stock_reservation WHERE checkout_id = $1 AND order_uuid IS NOT NULL", [checkoutId]);
    return rows[0] ? get<Order>("order").find(item => item.uuid === rows[0]!.order_uuid) : undefined;
}
const orderOf = (payment: string) => get<Order>("order").find(item => item.payment?.some(entry => (entry.config as { payment_id?: string }).payment_id === payment));

describe("the webhook of Stripe", function () {
    it("makes the order of a paid checkout once, with what the buyer gave at Stripe", async function () {
        const article = await createArticle({ price: 10, stock: 2 });
        const open = await checkout(await createCart(key, [{ uuid: article.uuid, amount: 1 }]));
        open.status = "complete";
        assert.match((await send("checkout.session.completed", paid(open, "pi_once")))[0]!, /recorded/);
        assert.match((await send("checkout.session.completed", paid(open, "pi_once")))[0]!, /known/);
        const order = orderOf("pi_once");
        assert.equal(order?.status, "confirmed");
        assert.deepEqual([order?.email, order?.invoice_name, order?.invoice_city], ["buyer@example.com", "Buyer", "Bonn"]);
        assert.equal(stockOf(article.uuid), 1);
    });

    it("refuses a notification that is not from Stripe, or an old one", async function () {
        const article = await createArticle({ price: 10, stock: 1 });
        const open = await checkout(await createCart(key, [{ uuid: article.uuid, amount: 1 }]));
        assert.ok(await reason(() => send("checkout.session.completed", paid(open, "pi_forged"), { secret: "whsec_other" })));
        assert.ok(await reason(() => send("checkout.session.completed", paid(open, "pi_forged"), { time: Math.floor(Date.now() / 1000) - 3600 })));
        assert.equal(orderOf("pi_forged"), undefined);
    });

    it("makes the order of a payment that takes days at once, and cancels it when the payment fails", async function () {
        const article = await createArticle({ price: 10, stock: 1 });
        const open = await checkout(await createCart(key, [{ uuid: article.uuid, amount: 1 }]));
        open.status = "complete";
        await send("checkout.session.completed", { ...paid(open, "pi_debit"), payment_status: "unpaid" });
        const order = await pendingOf(open.id);
        assert.equal(order?.status, "pending");
        assert.equal(stockOf(article.uuid), 0);
        await send("checkout.session.async_payment_failed", { id: open.id, mode: "payment" });
        assert.equal(get<Order>("order").find(item => item.uuid === order?.uuid)?.status, "cancelled");
        assert.equal(stockOf(article.uuid), 1);
        assert.equal(orderOf("pi_debit"), undefined);
    });

    it("confirms the order of a payment that takes days when it arrives", async function () {
        const article = await createArticle({ price: 10, stock: 1 });
        const open = await checkout(await createCart(key, [{ uuid: article.uuid, amount: 1 }]));
        open.status = "complete";
        await send("checkout.session.completed", { ...paid(open, "pi_late"), payment_status: "unpaid" });
        const order = await pendingOf(open.id);
        assert.match((await send("checkout.session.async_payment_succeeded", paid(open, "pi_late")))[0]!, /recorded/);
        assert.equal(orderOf("pi_late")?.uuid, order?.uuid);
        assert.equal(orderOf("pi_late")?.status, "confirmed");
        assert.equal(await pendingOf(open.id), undefined);
        assert.equal(stockOf(article.uuid), 0);
    });

    it("makes the order of a checkout that costs nothing", async function () {
        const article = await createArticle({ price: 10, stock: 1 });
        const open = await checkout(await createCart(key, [{ uuid: article.uuid, amount: 1 }]));
        open.status = "complete";
        await send("checkout.session.completed", { ...paid(open, "pi_free"), payment_status: "no_payment_required", amount_total: 0, payment_intent: null });
        assert.equal(orderOf(open.id)?.status, "confirmed");
        assert.equal(stockOf(article.uuid), 0);
        const { rows } = await connection.query("SELECT 1 FROM stock_reservation WHERE checkout_id = $1", [open.id]);
        assert.equal(rows.length, 0);
    });
});

describe("the stock of an open checkout", function () {
    it("is not sold to someone else, and comes back when the checkout expires", async function () {
        const article = await createArticle({ price: 10, stock: 1 });
        const [first, second] = [await createCart(key, [{ uuid: article.uuid, amount: 1 }]), await createCart(key, [{ uuid: article.uuid, amount: 1 }])];
        const open = await checkout(first);
        assert.equal(stockOf(article.uuid), 0);
        assert.equal(await reason(() => checkout(second)), "sold_out");
        await send("checkout.session.expired", { id: open.id, mode: "payment" });
        assert.equal(stockOf(article.uuid), 1);
    });

    it("comes back when the buyer changes the cart - the checkout can not be paid anymore", async function () {
        const article = await createArticle({ price: 10, stock: 2 });
        const cart = await createCart(key, [{ uuid: article.uuid, amount: 2 }]);
        const open = await checkout(cart);
        await hook["cart/set-amount"](cart, article.uuid, 1);
        assert.equal(open.status, "expired");
        assert.equal(stockOf(article.uuid), 2);
    });

    it("can not be changed once it is paid", async function () {
        const article = await createArticle({ price: 10, stock: 1 });
        const cart = await createCart(key, [{ uuid: article.uuid, amount: 1 }]);
        (await checkout(cart)).status = "complete";
        assert.equal(await reason(() => hook["cart/set-amount"](cart, article.uuid, 0)), "checkout_paid");
        assert.equal(stockOf(article.uuid), 0);
    });
});

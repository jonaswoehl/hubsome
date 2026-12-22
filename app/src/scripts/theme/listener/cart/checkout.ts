import type { Context, Country, ListenerTarget, PaymentMethod, SessionData } from "@src/types/index.js";

import { StockError } from "@src/scripts/hook/article/stock/shared.js";
import { isEmail } from "@src/scripts/shared/email.js";

/** the payment methods hubsome takes an order for without a provider - paid later, by the buyer */
export const paymentTypeOffline = ["invoice", "pre_payment", "cash"];

const required = ["email", "invoice_name", "invoice_street", "invoice_postal_code", "invoice_city", "invoice_country"];

/**
 * orders the cart `option-identifier` of the visitor with a payment method that needs no provider (invoice,
 * pre-payment, cash) - `option-payment_method` or the input `payment_method` names it. the inputs:
 * `email`, `invoice_name`, `invoice_street`, `invoice_street_number`, `invoice_postal_code`, `invoice_city`,
 * `invoice_country` (the uuid of a country), and with the checkbox `shipment_different` the same with `shipment_`.
 * a checkbox `terms` has to be checked if the form has one.
 *
 * the order is `pending` until the backend confirms the payment, the buyer gets the mail `order_created` with the
 * description of the payment method (e.g. the bank account). it sets the temporary value `checkout_order`
 * (`{ uuid, reference_number, total, payment_method }`), or `checkout_error` (`{ code, field?, article_uuid? }`,
 * `code` e.g. `field_missing`, `email_invalid`, `terms_missing`, `cart_empty`, `payment_method_invalid`,
 * `sold_out`, `insufficient_stock` or a voucher code like `voucher_exhausted`) with `checkout_input`, what was entered
 * (by the name of the input), to fill the form again - and refreshes
 */
export default async function (
    target: ListenerTarget[],
    options: Record<string, any>,
    context: SessionData,
    utility: Context
) {
    const { client, hook, session, setTempValue, locale } = utility;
    const targets = Array.isArray(target) ? target : [target];
    const value = function (name: string): string | boolean | null {
        const item = targets.find(entry => entry?.attributes?.name === name);
        if (!item) {
            return null;
        }
        return typeof item.value === "string" ? item.value.trim() : (item.value as boolean | null);
    };
    // the item, or null - the hook throws for an unknown one
    const find = function <T>(resourceFound: string, uuidFound: unknown): T | null {
        if (typeof uuidFound !== "string" || !uuidFound) {
            return null;
        }
        try {
            return hook["cache/get-resource-by-key"]<T>(resourceFound, "uuid", uuidFound) ?? null;
        } catch (error) {
            return null;
        }
    };
    // what the buyer entered, to fill the form again after the refresh
    const input: Record<string, string | boolean> = {};
    for (const entry of targets) {
        const name = entry?.attributes?.name;
        if (typeof name === "string" && (typeof entry.value === "string" || typeof entry.value === "boolean")) {
            input[name] = entry.value;
        }
    }
    const fail = async function (error: Record<string, unknown>) {
        setTempValue("checkout_error", error);
        setTempValue("checkout_input", input);
        await client.refresh();
    };
    setTempValue("checkout_order", null);
    const { resource, uuid } = session.getIssuer();
    // a member (or a custom resource on the member template) has an address, a guest none
    const issuer = (resource !== "guest" ? find<{ email?: string | null }>(resource, uuid) : null) ?? {};
    const data: Record<string, string | null> = {};
    for (const name of [...required, "invoice_street_number"]) {
        const item = value(name);
        data[name] = typeof item === "string" && item ? item : null;
    }
    // a signed in member may leave the address out - the one they signed in with is taken
    if (!data.email && issuer.email) {
        data.email = issuer.email;
    }
    for (const name of required) {
        if (!data[name]) {
            return fail({ code: "field_missing", field: name });
        }
    }
    if (!isEmail(data.email)) {
        return fail({ code: "email_invalid", field: "email" });
    }
    const terms = targets.find(entry => entry?.attributes?.name === "terms");
    if (terms && terms.value !== true) {
        return fail({ code: "terms_missing", field: "terms" });
    }
    const countryValid = (uuidCountry: string | null) => !!find<Country>("country", uuidCountry);
    if (!countryValid(data.invoice_country ?? null)) {
        return fail({ code: "field_missing", field: "invoice_country" });
    }
    const shipmentDifferent = value("shipment_different") === true;
    const shipment: Record<string, string | null> = {};
    for (const name of ["name", "street", "street_number", "postal_code", "city", "country"]) {
        const item = shipmentDifferent ? value(`shipment_${name}`) : data[`invoice_${name}`] ?? null;
        shipment[name] = typeof item === "string" && item ? item : null;
    }
    if (shipmentDifferent) {
        for (const name of ["name", "street", "postal_code", "city", "country"]) {
            if (!shipment[name]) {
                return fail({ code: "field_missing", field: `shipment_${name}` });
            }
        }
        if (!countryValid(shipment.country ?? null)) {
            return fail({ code: "field_missing", field: "shipment_country" });
        }
    }
    const paymentMethodUuid = options.payment_method ?? value("payment_method");
    const paymentMethod = find<PaymentMethod>("payment_method", paymentMethodUuid);
    if (!paymentMethod || !paymentMethod.active || !paymentTypeOffline.includes(paymentMethod.type)) {
        return fail({ code: "payment_method_invalid", field: "payment_method" });
    }
    const cart = await hook["cart/initialize"](resource, uuid, options.identifier);
    if (!cart.article?.length) {
        return fail({ code: "cart_empty" });
    }
    try {
        const order = await hook["order/create-from-cart"](cart.uuid, {
            resource,
            resource_uuid: uuid,
            email: data.email ?? null,
            invoice_name: data.invoice_name ?? null,
            invoice_street: data.invoice_street ?? "",
            invoice_street_number: data.invoice_street_number ?? null,
            invoice_postal_code: data.invoice_postal_code ?? "",
            invoice_city: data.invoice_city ?? "",
            invoice_country_uuid: data.invoice_country ?? "",
            shipment_name: shipment.name ?? null,
            shipment_street: shipment.street ?? "",
            shipment_street_number: shipment.street_number ?? "",
            shipment_postal_code: shipment.postal_code ?? "",
            shipment_city: shipment.city ?? "",
            shipment_country_uuid: shipment.country ?? "",
            payment_method_uuid: paymentMethod.uuid,
            locale: locale.getCurrent(),
            status: "pending",
            source: "core"
        });
        setTempValue("checkout_error", null);
        setTempValue("checkout_input", null);
        setTempValue("checkout_order", {
            uuid: order.uuid,
            reference_number: order.reference_number,
            total: order.total,
            payment_method: {
                uuid: paymentMethod.uuid,
                name: paymentMethod.name,
                type: paymentMethod.type,
                description_html: (paymentMethod as { description_html?: string | null }).description_html ?? null
            }
        });
        await client.refresh();
    } catch (error) {
        if (error instanceof StockError) {
            const stock = error.data as { article_uuid: string; stock_available: number | null };
            return fail({ code: error.reason, article_uuid: stock.article_uuid, stock_available: stock.stock_available });
        }
        if (typeof error === "string" && error.startsWith("voucher_")) {
            return fail({ code: error });
        }
        console.error("[@hubsome/cart/checkout]", error);
        return fail({ code: "checkout_failed" });
    }
}

import type { API, Article, CartLine, Country, Order, OrderInsert, PaymentMethod } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import { assertApiResourceAccess, filterApiReachable, toApiItem } from "@src/scripts/api/guard.js";
import { isLocaleSupported } from "@src/scripts/locale/request.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { isEmail } from "@src/scripts/shared/email.js";
import orderSetup from "@src/scripts/database/order/setup.js";
import { getColumnLength } from "@src/scripts/database/setup/utility.js";

/** what an order takes as a text - at most as long as its column (database/order/setup.ts) */
const textMax = Object.fromEntries([
    "email",
    "invoice_name",
    "invoice_street",
    "invoice_street_number",
    "invoice_city",
    "invoice_postal_code",
    "shipment_name",
    "shipment_street",
    "shipment_street_number",
    "shipment_city",
    "shipment_postal_code"
].map(column => [column, getColumnLength(orderSetup, column)]));
const localeMax = getColumnLength(orderSetup, "locale");
const paymentMethodMax = getColumnLength(orderSetup, "payment_method_uuid");
/** a country is written as the uuid of its column */
const countryMax = getColumnLength(orderSetup, "invoice_country_uuid");

const property = new Set([
    ...Object.keys(textMax),
    "article", "invoice_country", "shipment_country", "locale", "member_uuid", "payment_method_uuid", "status", "voucher_code"
]);

/**
 * the order as `order/create-from-cart` takes it, and its lines - checked, with a 422 that names what does not fit
 */
export function toOrderInput(body: unknown): { order: Partial<OrderInsert>; line: CartLine[]; country: { invoice: string | null; shipment: string | null }; member_uuid: string | null; voucher_code: string | null } {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new StatusError(422, "invalid_body", "an order is an object with article, the items");
    }
    const input = body as Record<string, unknown>;
    const unknown = Object.keys(input).filter(key => !property.has(key));
    if (unknown.length > 0) {
        throw new StatusError(422, "field_unknown", `an order does not take ${unknown.join(", ")}`);
    }
    const text = (key: string, max: number): string | null => {
        const value = input[key] ?? null;
        if (value !== null && (typeof value !== "string" || value.length > max)) {
            throw new StatusError(422, "invalid_body", `${key} is a text of at most ${max} characters or null`);
        }
        return value?.trim() || null;
    };
    const order: Record<string, string | null> = {};
    for (const [key, max] of Object.entries(textMax)) {
        order[key] = text(key, max);
    }
    if (order.email && !isEmail(order.email)) {
        throw new StatusError(422, "invalid_email", "email is not an email address");
    }
    const status = input.status ?? "pending";
    if (status !== "pending" && status !== "confirmed") {
        throw new StatusError(422, "invalid_body", "a new order is pending, or confirmed if it is paid already");
    }
    if (!Array.isArray(input.article) || input.article.length === 0) {
        throw new StatusError(422, "article_missing", "article is a list with at least one item, e.g. { \"uuid\": \"…\", \"amount\": 2 }");
    }
    const line = input.article.map(function (item: unknown, index) {
        const { uuid, amount = 1, comment = null, ...rest } = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        if (typeof uuid !== "string" || !uuid) {
            throw new StatusError(422, "article_invalid", `article[${index}] needs the uuid of an article`);
        }
        if (!Number.isInteger(amount) || (amount as number) < 1) {
            throw new StatusError(422, "article_invalid", `the amount of article[${index}] is a whole number from 1`);
        }
        if (comment !== null && typeof comment !== "string") {
            throw new StatusError(422, "article_invalid", `the comment of article[${index}] is a text or null`);
        }
        if (Object.keys(rest).length > 0) {
            throw new StatusError(422, "article_invalid", `article[${index}] does not take ${Object.keys(rest).join(", ")} - an item costs what the article costs`);
        }
        return { uuid, amount: amount as number, ...(comment ? { comment } : {}) };
    });
    return {
        order: { ...order, status, locale: text("locale", localeMax), payment_method_uuid: text("payment_method_uuid", paymentMethodMax) } as Partial<OrderInsert>,
        line,
        country: { invoice: text("invoice_country", countryMax), shipment: text("shipment_country", countryMax) },
        member_uuid: text("member_uuid", 36),
        voucher_code: text("voucher_code", 255)
    };
}

/** 
 * the uuid of a country given by its uuid or its code (`DE`, `DEU`) 
 */
function toCountry(value: string | null, name: string): string | null {
    if (!value) {
        return null;
    }
    const code = value.toUpperCase();
    const country = core.cache.core.get<Country>("country")
        ?.find(item => item.uuid === value || item.iso_code_a2?.toUpperCase() === code || item.iso_code_a3?.toUpperCase() === code);
    if (!country) {
        throw new StatusError(422, "country_invalid", `${name} is the uuid or the ISO code of a country of the instance`);
    }
    return country.uuid;
}

/**
 * an order through the api - an app, a till or another shop took it: the items with the prices and the stock of the
 * articles, a voucher, the addresses. it belongs to `member_uuid`, or to the api key. the order runs like one of the
 * website: the stock is reduced, the buyer gets the mail `order_created`, and its invoice if the settings say so
 */
export default async function (
    apiData: API | null,
    body: unknown
): Promise<Order> {
    if (!apiData) {
        throw new StatusError(401, "api_required", "an order is created by an api key");
    }
    assertApiResourceAccess(apiData, "order", "create");
    const { order: orderData, line, country, member_uuid: memberUuid, voucher_code: voucherCode } = toOrderInput(body);
    for (const item of line) {
        const article = core.cache.core.findResourceByKey<Article>("article", "uuid", item.uuid);
        if (!article || filterApiReachable(apiData, "article", [article as unknown as Record<string, unknown>]).length === 0) {
            throw new StatusError(422, "article_invalid", `the article ${item.uuid} does not exist or is out of reach`);
        }
    }
    let owner = { resource: "api", resource_uuid: apiData.uuid };
    if (memberUuid) {
        // an order in the name of a member - only of one the key may read
        assertApiResourceAccess(apiData, "member", "read");
        const member = core.cache.core.findResourceByKey<Record<string, unknown>>("member", "uuid", memberUuid);
        if (!member || filterApiReachable(apiData, "member", [member]).length === 0) {
            throw new StatusError(422, "member_invalid", `the member ${memberUuid} does not exist or is out of reach`);
        }
        owner = { resource: "member", resource_uuid: memberUuid };
    }
    if (orderData.payment_method_uuid && !core.cache.core.findResourceByKey<PaymentMethod>("payment_method", "uuid", orderData.payment_method_uuid)?.active) {
        throw new StatusError(422, "payment_method_invalid", "payment_method_uuid is an active payment method of the instance");
    }
    if (orderData.locale && !isLocaleSupported(orderData.locale)) {
        throw new StatusError(422, "locale_not_supported", `the locale ${orderData.locale} is not supported`);
    }
    const invoiceCountry = toCountry(country.invoice, "invoice_country");
    const shipmentCountry = toCountry(country.shipment, "shipment_country");
    const { uuid: cartUuid } = await hook["cart/create"]({ ...owner, identifier: `order-${shared.uuid.create()}` });
    try {
        await hook["cart/set-article"](cartUuid, line);
        if (voucherCode) {
            await hook["cart/set-voucher"](cartUuid, voucherCode);
        }
        const order = await hook["order/create-from-cart"](cartUuid, {
            ...orderData,
            ...owner,
            invoice_country_uuid: invoiceCountry,
            // shipped to the invoice address, unless another one is given
            ...(orderData.shipment_street
                ? { shipment_country_uuid: shipmentCountry }
                : {
                    shipment_name: orderData.shipment_name ?? orderData.invoice_name ?? null,
                    shipment_street: orderData.invoice_street,
                    shipment_street_number: orderData.invoice_street_number,
                    shipment_postal_code: orderData.invoice_postal_code,
                    shipment_city: orderData.invoice_city,
                    shipment_country_uuid: invoiceCountry
                }),
            source: "api"
        } as OrderInsert);
        return toApiItem(apiData, "order", order);
    } catch (error) {
        // the cart was only made for this order
        await hook["cart/delete"](cartUuid).catch(() => {});
        if (typeof error === "string" && error.startsWith("voucher_")) {
            throw new StatusError(422, error, `the voucher can not be redeemed: ${error}`);
        }
        throw error;
    }
}

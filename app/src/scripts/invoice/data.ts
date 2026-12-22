import type { Business, Country, InvoiceAddress, InvoiceData, InvoiceSeller, Order, ResourceUUID, Setting, SettingCoreInvoice } from "@types";

import { getReferenceVariables } from "@src/scripts/database/setting/core/reference.js";
import { roundToCent } from "@src/scripts/shared/price.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { getPersonName } from "@src/scripts/shared/issuer.js";

/**
 * what an invoice says, from an order and the settings - without the database, so it is the same in the tests. the
 * result is kept with the invoice: a later change of the shop, the business, the article or the tax rate does not
 * touch it
 */

/** what the law asks for on an invoice (§ 14 UStG) - the tax number or the vat id, one is enough */
const sellerRequired = ["name", "street", "postal_code", "city"] as const;

type Address = {
    name?: string | null;
    street?: string | null;
    street_number?: string | null;
    postal_code?: string | null;
    city?: string | null;
    country_uuid?: ResourceUUID | null;
};

function toAddress(address: Address, countries: Country[]): InvoiceAddress {
    return {
        name: address.name || null,
        street: address.street || null,
        street_number: address.street_number || null,
        postal_code: address.postal_code || null,
        city: address.city || null,
        country: countries.find(item => item.uuid === address.country_uuid)?.name ?? null
    };
}

/**
 * the uuid of the business that writes the invoices: the one of the invoice settings, otherwise the business of the
 * brand - null while neither is set
 */
export function getSellerUuid(setting: Pick<Setting["core"], "brand" | "invoice">): ResourceUUID | null {
    return setting.invoice?.business?.uuid || setting.brand?.business?.uuid || null;
}

/**
 * who writes the invoices, as it is printed on them: the business of the invoices (see `getSellerUuid`)
 */
export function getSeller(business: Partial<Business> | null, countries: Country[]): InvoiceSeller {
    return {
        ...toAddress(business ?? {}, countries),
        tax_number: business?.tax_number || null,
        vat_id: business?.vat_id || null,
        email: business?.email || null,
        phone: business?.phone || null,
        bank_holder: business?.bank_holder || null,
        bank_iban: business?.bank_iban || null,
        bank_bic: business?.bank_bic || null
    };
}

/**
 * what is missing of the seller, by the name of the field of the business - empty once invoices can be made
 */
export function getSellerMissing(seller: InvoiceSeller): string[] {
    const missing: string[] = sellerRequired.filter(key => !seller[key]);
    if (!seller.tax_number && !seller.vat_id) {
        missing.push("tax_number");
    }
    return missing;
}

/**
 * a date as the day it is at the instance (`yyyy-mm-dd`)
 */
export function toDay(date: Date, timeZone?: string): string {
    const { year, month, day } = getReferenceVariables(date, timeZone);
    return `${year}-${month}-${day}`;
}

/**
 * the day some days later
 */
function addDays(day: string, amount: number): string {
    const date = new Date(`${day}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + amount);
    return date.toISOString().slice(0, 10);
}

/**
 * whether an order is paid: a payment of a provider was recorded, or its status is beyond `pending`. an order paid by
 * invoice may be shipped before the money arrives, so its status says nothing
 */
export function isOrderPaid(order: Pick<Order, "status" | "payment" | "payment_method">): boolean {
    if (order.payment?.length) {
        return true;
    }
    return !["pending", "cancelled"].includes(order.status) && order.payment_method?.type !== "invoice";
}

export function buildInvoice(order: Order, setting: Setting["core"], option: {
    countries: Country[];
    /** the businesses of the instance - the one that writes the invoices is taken from them, see `getSellerUuid` */
    businesses: Partial<Business>[];
    locale: string;
    date?: Date;
    timeZone?: string;
    /** left out, it is told from the order, see `isOrderPaid` */
    paid?: boolean | undefined;
}): InvoiceData {
    const { countries, locale, timeZone } = option;
    const settingInvoice: SettingCoreInvoice = setting.invoice;
    if (!order.article?.length) {
        throw new StatusError(422, "invoice_order_empty", `the order ${order.reference_number} has no items`);
    }
    const sellerUuid = getSellerUuid(setting);
    const business = sellerUuid ? option.businesses.find(item => item.uuid === sellerUuid) ?? null : null;
    if (!business) {
        throw new StatusError(422, "invoice_seller_missing", "no business writes the invoices - set the business of the brand or of the invoices", { missing: ["business"] });
    }
    const seller = getSeller(business, countries);
    const missing = getSellerMissing(seller);
    if (missing.length > 0) {
        throw new StatusError(422, "invoice_seller_missing", `the business ${business.name} lacks ${missing.join(", ")} for an invoice`, { missing, business_uuid: business.uuid });
    }
    const line = order.article.map(function ({ snapshot }) {
        return {
            name: String(snapshot.name),
            reference_number: snapshot.reference_number || null,
            comment: snapshot.comment || null,
            amount: Number(snapshot.amount),
            tax_rate: Number(snapshot.tax_rate) || 0,
            price: Number(snapshot.price_sales) || 0,
            total: roundToCent(Number(snapshot.total.net.price_sales) || 0),
            discount: roundToCent(Number(snapshot.discount?.net) || 0)
        };
    });
    // the gross is what the buyer pays. the tax is rounded per rate and the net is the rest, so both always add up to it
    const gross = roundToCent(order.total.gross.price_sales);
    const tax = order.total.tax
        .map(item => ({ rate: item.rate, total: roundToCent(item.total) }))
        .sort((a, b) => b.rate - a.rate);
    const net = roundToCent(gross - tax.reduce((sum, item) => sum + item.total, 0));
    const discount = roundToCent(line.reduce((sum, item) => sum + item.discount, 0));
    const day = toDay(option.date ?? new Date(), timeZone);
    const paid = option.paid ?? isOrderPaid(order);
    const issuer = order.issuer as { first_name?: string | null; last_name?: string | null; name?: string | null } | undefined;
    return {
        locale,
        currency: order.article[0]?.snapshot.currency ?? "eur",
        date: day,
        due_date: !paid && settingInvoice.due_days !== null ? addDays(day, settingInvoice.due_days) : null,
        paid,
        seller,
        buyer: {
            ...toAddress({
                name: order.invoice_name || issuer?.name || getPersonName(issuer) || null,
                street: order.invoice_street,
                street_number: order.invoice_street_number,
                postal_code: order.invoice_postal_code,
                city: order.invoice_city,
                country_uuid: order.invoice_country_uuid
            }, countries),
            email: order.email ?? null
        },
        order: {
            uuid: order.uuid,
            reference_number: order.reference_number,
            date: toDay(new Date(order.created_at), timeZone)
        },
        payment_method: order.payment_method ? { name: String(order.payment_method.name), type: order.payment_method.type } : null,
        line,
        total: { subtotal: roundToCent(net + discount), discount, net, tax, gross },
        voucher_code: order.voucher_code ?? null,
        note: settingInvoice.note || null,
        cancelled: null
    };
}

/**
 * what the cancellation of an invoice says: the same with every amount negative, and which invoice it takes back
 */
export function buildCancellation(
    invoice: { reference_number: string; data: InvoiceData },
    option: { date?: Date; timeZone?: string } = {}
): InvoiceData {
    const { data } = invoice;
    // no -0
    const negate = (value: number) => (value === 0 ? 0 : -value);
    return {
        ...data,
        date: toDay(option.date ?? new Date(), option.timeZone),
        due_date: null,
        line: data.line.map(item => ({ ...item, amount: negate(item.amount), total: negate(item.total), discount: negate(item.discount) })),
        total: {
            subtotal: negate(data.total.subtotal),
            discount: negate(data.total.discount),
            net: negate(data.total.net),
            tax: data.total.tax.map(item => ({ rate: item.rate, total: negate(item.total) })),
            gross: negate(data.total.gross)
        },
        cancelled: { reference_number: invoice.reference_number, date: data.date }
    };
}

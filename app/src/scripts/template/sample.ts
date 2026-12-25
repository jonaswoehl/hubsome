/**
 * the example data a template is rendered with in its preview and its test email (template/edit): what the mails and
 * documents of hubsome hand their templates - a signin, a signup, a password reset, a member, an order and an invoice -
 * made up, never taken from the records of the instance, so a test email to any address tells nothing about a
 * customer. a template finds every key in it, whatever it is for: one written for an email of an extension finds the
 * values it knows and renders the rest empty, as a template does with a key it does not get
 */

import type { Business, Country, InvoiceData, InvoiceType, Order, OrderArticleSnapshot, Setting } from "@types";

import core from "@src/scripts/core/index.js";
import { buildInvoice, getSeller, getSellerMissing, getSellerUuid } from "@src/scripts/invoice/data.js";
import { getOrderTotal } from "@src/scripts/database/order/shared.js";
import { getMailContext } from "@src/scripts/email/render.js";
import { getRootUrl } from "@src/scripts/route/root-url.js";

/** the invoice of the example order, as the document of an invoice gets it (see `renderInvoicePdf`) */
export type TemplateSampleInvoice = { reference_number: string; type: InvoiceType; data: InvoiceData };

/** the seller of the example invoice - while the instance has no business that may write invoices */
const sampleSeller: Partial<Business> = {
    uuid: "sample-seller",
    name: "Example Ltd.",
    street: "Example Street",
    street_number: "1",
    postal_code: "12345",
    city: "Example City",
    tax_number: "12/345/67890",
    vat_id: "DE123456789",
    email: "shop@example.com"
};

/**
 * the context of a template in its preview and its test email, in a language of the website
 */
export function getTemplateSampleContext(locale: string): Record<string, any> {
    const url = `${getRootUrl()}/`;
    const order = getSampleOrder();
    return {
        ...getMailContext(),
        connection: { request: { locale, query: {}, initial: true } },
        country: core.cache.core.get<Country>("country") ?? [],
        url,
        pending: false,
        signin: {
            url: `${url}signin?token=example`,
            code: "123456",
            token: null,
            issuer: { resource: "member", first_name: "Erika", last_name: "Mustermann", email: "erika@example.com" }
        },
        signup: { url: `${url}signup?token=example`, code: "123456" },
        password_reset: { url: `${url}password-reset?token=example` },
        member: { uuid: "sample-member", first_name: "Erika", last_name: "Mustermann", email: "erika@example.com", resource: "member" },
        order,
        order_mail: { kind: "order_created", currency: order.article[0]?.snapshot.currency ?? "eur" },
        invoice: (() => {
            const invoice = getSampleInvoice(locale, order);
            return { ...invoice.data, reference_number: invoice.reference_number, type: invoice.type };
        })()
    };
}

/**
 * the invoice of the example order, by the business that writes the invoices of the instance - or by an example
 * seller, while there is none or it lacks what an invoice needs
 */
export function getSampleInvoice(locale: string, order: Order = getSampleOrder()): TemplateSampleInvoice {
    const setting = core.cache.core.get<Setting>("setting");
    const countries = core.cache.core.get<Country>("country") ?? [];
    const businesses = core.cache.core.get<Business>("business") ?? [];
    // checked before, as an invoice without its seller is refused with a status that is logged
    const sellerUuid = getSellerUuid(setting.core);
    const business = sellerUuid ? businesses.find(item => item.uuid === sellerUuid) ?? null : null;
    const data = business && getSellerMissing(getSeller(business, countries)).length === 0
        ? buildInvoice(order, setting.core, { countries, businesses, locale, paid: false })
        : buildInvoice(
            order,
            { ...setting.core, invoice: { ...setting.core.invoice, business: { uuid: sampleSeller.uuid } } } as Setting["core"],
            {
                countries,
                businesses: [{ ...sampleSeller, ...(countries[0] ? { country_uuid: countries[0].uuid } : {}) }],
                locale,
                paid: false
            }
        );
    return { reference_number: "RE-00001", type: "invoice", data };
}

/**
 * an order of two articles to an example address, one of them with a comment - not paid yet
 */
function getSampleOrder(): Order {
    const countries = core.cache.core.get<Country>("country") ?? [];
    const country = countries[0]?.uuid ?? null;
    const snapshot: OrderArticleSnapshot[] = [
        getSampleLine("Example article", 2, 24.9, 19, "Size M"),
        getSampleLine("Another article", 1, 9.5, 7)
    ];
    const address = {
        name: "Erika Mustermann",
        street: "Example Street",
        street_number: "12",
        postal_code: "12345",
        city: "Example City",
        country_uuid: country
    };
    return {
        uuid: "sample-order",
        reference_number: "00001",
        status: "pending",
        created_at: new Date(),
        email: "erika@example.com",
        invoice_name: address.name,
        invoice_street: address.street,
        invoice_street_number: address.street_number,
        invoice_postal_code: address.postal_code,
        invoice_city: address.city,
        invoice_country_uuid: address.country_uuid,
        shipment_name: address.name,
        shipment_street: address.street,
        shipment_street_number: address.street_number,
        shipment_postal_code: address.postal_code,
        shipment_city: address.city,
        shipment_country_uuid: address.country_uuid,
        article: snapshot.map(item => ({ snapshot: item })),
        total: getOrderTotal(snapshot),
        payment: null,
        payment_method: { name: "Prepayment", description_html: "<p>Please transfer the total to the account on the invoice.</p>" },
        invoice: null,
        voucher_code: null
    } as unknown as Order;
}

/**
 * a line of the example order - net prices, as an order keeps them
 */
function getSampleLine(name: string, amount: number, price: number, taxRate: number, comment: string = ""): OrderArticleSnapshot {
    return {
        name,
        amount,
        price_sales: price,
        price_cost: 0,
        total: { net: { price_sales: Math.round(amount * price * 100) / 100, price_cost: 0 } },
        tax_rate: taxRate,
        currency: "eur",
        reference_number: null as never,
        comment
    };
}

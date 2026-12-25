import type { Country, EmailData, Invoice, Order, Setting } from "@types";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import send from "@src/scripts/email/send.js";
import { getMailContext, getMailLocale, renderMailTemplate, translateMail } from "@src/scripts/email/render.js";
import { getDefault as getLocaleDefault } from "@src/scripts/locale/request.js";

export type OrderMailKind = "order_created" | "order_updated" | "order_cancelled";

/** the subjects of the mails - hubsome brings them in English and German, the backend translates them further */
const subject: Record<OrderMailKind, { 
    term: string; 
    de: string 
}> = {
    order_created: { 
        term: "Your order {number}", 
        de: "Ihre Bestellung {number}" 
    },
    order_updated: { 
        term: "Your order {number} was updated", 
        de: "Ihre Bestellung {number} wurde aktualisiert" 
    },
    order_cancelled: { 
        term: "Your order {number} was cancelled", 
        de: "Ihre Bestellung {number} wurde storniert" 
    }
};

const subjectNotify = { term: "New order {number}", de: "Neue Bestellung {number}" };

/**
 * the mail of an order to the buyer, written in the language they ordered in - with the invoice (or its cancellation)
 * that was made with it attached
 */
export async function sendOrderMail(order: Order, kind: OrderMailKind, invoice?: Invoice | null): Promise<void> {
    const setting = core.cache.core.get<Setting>("setting");
    const mailSetting = setting.core.order?.mail;
    const recipient = order.email || (order.issuer as { email?: string | null } | undefined)?.email || null;
    const sendCustomer = mailSetting?.customer !== false && !!recipient;
    const notify = kind === "order_created" ? mailSetting?.notify?.trim() || null : null;
    if (!sendCustomer && !notify) {
        return;
    }
    const value = { number: order.reference_number };
    const attachments = await getAttachment(invoice);
    if (sendCustomer) {
        const locale = getMailLocale(order.locale);
        const html = await renderOrderMail(order, kind, locale);
        const title = translateMail(subject[kind], locale, value);
        await send(
            {
                subject: title,
                text: `${title}\n\n${setting.core.link.root.name ?? ""}`,
                html,
                ...attachments
            },
            { email: recipient! }
        );
    }
    if (notify) {
        const localeDefault = getLocaleDefault();
        const html = await renderOrderMail(order, kind, localeDefault);
        const title = translateMail(subjectNotify, localeDefault, value);
        await send(
            { subject: title, text: title, html, ...attachments },
            { email: notify }
        );
    }
}

/**
 * sends the mail in the background - for the hooks of the orders, which do not wait for it and do not fail by it
 */
export function queueOrderMail(order: Order | null | undefined, kind: OrderMailKind, invoice?: Invoice | null): void {
    if (!order) {
        return;
    }
    sendOrderMail(order, kind, invoice).catch(function (error) {
        console.error(`[email/order] the mail ${kind} of the order ${order.reference_number} was not sent`, error);
    });
}

/** 
 * the invoice as an attachment - a mail goes out without it when the document can not be made 
 */
async function getAttachment(invoice?: Invoice | null): Promise<Pick<EmailData, "attachments">> {
    if (!invoice) {
        return {};
    }
    try {
        const { pdf, name } = await hook["order/invoice/get-pdf"](invoice.uuid);
        return { attachments: [{ filename: name, content: pdf, contentType: "application/pdf" }] };
    } catch (error) {
        console.error(`[email/order] the invoice ${invoice.reference_number} could not be attached`, error);
        return {};
    }
}

/**
 * the html of the mail of an order in a language
 */
async function renderOrderMail(order: Order, kind: OrderMailKind, locale: string): Promise<string> {
    return await renderMailTemplate(kind, {
        ...getMailContext(),
        country: core.cache.core.get<Country>("country"),
        order,
        order_mail: {
            kind,
            // the currency of the lines - an order is paid in one
            currency: order.article?.[0]?.snapshot?.currency ?? "eur"
        }
    }, locale);
}

import type { Country, EmailData, Invoice, Order, Setting, Template } from "@types";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import send from "@src/scripts/email/send.js";
import { applyTemplateCss } from "@src/scripts/email/shared.js";
import { getDefault as getTemplateDefault } from "@src/scripts/database/template/shared.js";
import { getDefault as getLocaleDefault, getSupportedOrDefault } from "@src/scripts/locale/request.js";
import { translateFrontendDefault } from "@src/scripts/helper/localize.js";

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
    const locale = getSupportedOrDefault(order.locale);
    const number = order.reference_number;
    const attachments = await getAttachment(invoice);
    if (sendCustomer) {
        const html = await renderOrderMail(order, kind, locale, setting);
        const title = translateFrontendDefault(subject[kind].term, locale, { de: subject[kind].de });
        await send(
            {
                subject: fill(title, number),
                text: `${fill(title, number)}\n\n${setting.core.link.root.name ?? ""}`,
                html,
                ...attachments
            },
            { email: recipient! }
        );
    }
    if (notify) {
        const localeDefault = getLocaleDefault();
        const html = await renderOrderMail(order, kind, localeDefault, setting);
        const title = translateFrontendDefault(subjectNotify.term, localeDefault, { de: subjectNotify.de });
        await send(
            { subject: fill(title, number), text: fill(title, number), html, ...attachments },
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

async function renderOrderMail(order: Order, kind: OrderMailKind, locale: string, setting: Setting): Promise<string> {
    const template = core.cache.core.get<Template>("template")?.find(function (item) {
        return item.type === "view" && item.kind === "email" && item.code === kind;
    });
    const html = template?.html?.trim()
        ? template.html
        : ((await getTemplateDefault("view", "email", kind)).content.find(item => item.type === "html")?.data as string) ?? "";
    const context = {
        setting,
        site: {
            name: setting.core.link.root.name,
            url: { root: setting.core.link.root }
        },
        connection: { request: { locale, query: {}, initial: true } },
        country: core.cache.core.get<Country>("country"),
        order,
        order_mail: {
            kind,
            // the currency of the lines - an order is paid in one
            currency: order.article?.[0]?.snapshot?.currency ?? "eur"
        },
        layout: false,
        prevent_callback: true
    };
    const rendered = await core.engine.frontend.renderString(html, context);
    return template?.css?.trim()
        ? await applyTemplateCss(rendered, template.css, template.inline_css)
        : rendered;
}

function fill(text: string, number: string): string {
    return text.replaceAll("{number}", number);
}

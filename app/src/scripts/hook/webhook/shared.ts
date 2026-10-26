import type { WebhookInsert, WebhookMethod, WebhookUpdate } from "@src/types/index.js";

import shared from "@src/scripts/shared/index.js";
import { subscriptionPattern } from "@src/scripts/webhook/catalog.js";

/** the http methods a webhook can be sent with */
export const webhookMethod: WebhookMethod[] = ["post", "put", "patch", "delete", "get"];

/** the length of a new secret in bytes - it is written as hex, twice as long */
const secretLength = 32;

export function createSecret(): string {
    return shared.token.create(secretLength);
}

/**
 * checks and tidies what a webhook is created or updated with - throws why it can not be stored
 */
export function normalizeWebhook<T extends WebhookInsert | WebhookUpdate>(webhookData: T): T {
    const name = webhookData.name?.trim();
    if (!name) {
        throw "a webhook requires a name";
    }
    const url = webhookData.url?.trim();
    if (!url) {
        throw "a webhook requires the url it is sent to";
    }
    let urlParsed: URL;
    try {
        urlParsed = new URL(url);
    } catch (error) {
        throw `invalid url ${url}`;
    }
    if (urlParsed.protocol !== "https:" && urlParsed.protocol !== "http:") {
        throw "the url of a webhook has to start with https:// or http://";
    }
    const method = (webhookData.method ?? "post").toLowerCase() as WebhookMethod;
    if (!webhookMethod.includes(method)) {
        throw `invalid http method ${webhookData.method} - one of ${webhookMethod.join(", ")}`;
    }
    const eventInput: string[] = webhookData.event ?? [];
    const event = Array.from(new Set(eventInput.map(item => item.trim()).filter(Boolean)));
    const eventInvalid = event.filter(item => !subscriptionPattern.test(item));
    if (eventInvalid.length > 0) {
        throw `invalid event key(s): ${eventInvalid.join(", ")} - e.g. page.update, page.* or *`;
    }
    return {
        ...webhookData,
        name,
        description: webhookData.description?.trim() || null,
        url: urlParsed.toString(),
        method,
        event
    };
}

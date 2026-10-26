import type { Webhook, WebhookRaw } from "@types";

export function extend(webhookItem: WebhookRaw): Webhook {
    const item = webhookItem as Partial<WebhookRaw> & Webhook;
    const secret = item.secret;
    delete item.secret;
    item.secret_hint = secret ? `${secret.slice(0, 4)}…${secret.slice(-4)}` : null;
    item.event = Array.isArray(item.event) ? item.event : [];
    item.method = (typeof item.method === "string" ? item.method.toLowerCase() : "post") as Webhook["method"];
    item._resource = "webhook";
    return item;
}

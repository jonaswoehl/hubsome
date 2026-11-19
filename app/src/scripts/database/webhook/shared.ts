import type { Webhook, WebhookRaw } from "@types";

import { decryptOrNull } from "@src/scripts/shared/password.js";

/** 
 * the first and the last characters of the secret - stored encrypted, so it is read for them 
 */
function getSecretHint(secret: string | undefined): string | null {
    if (!secret) {
        return null;
    }
    const plain = decryptOrNull(secret, "the secret of a webhook");
    return plain ? `${plain.slice(0, 4)}…${plain.slice(-4)}` : null;
}

export function extend(webhookItem: WebhookRaw): Webhook {
    const item = webhookItem as Partial<WebhookRaw> & Webhook;
    const secret = item.secret;
    delete item.secret;
    item.secret_hint = getSecretHint(secret);
    item.event = Array.isArray(item.event) ? item.event : [];
    item.method = (typeof item.method === "string" ? item.method.toLowerCase() : "post") as Webhook["method"];
    item._resource = "webhook";
    return item;
}

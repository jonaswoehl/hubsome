import type { Application, Request, Response } from "express";

import express from "express";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import * as config from "@src/config.js";

/** the address a payment provider sends its notifications to - one per payment method */
export const paymentWebhookPath = "/payment-webhook";

/** the exact bytes of the body - stripe signs them, a parsed or re-encoded body would not match */
const readBody = express.raw({ type: () => true, limit: config.app.body_limit });

/**
 * the webhook of the payment methods (paypal, stripe): `POST /payment-webhook/{uuid of the payment method}`.
 * public and ahead of the session, like the http routes of the extensions - the notification proves itself
 * (signature or check with the provider), see `subscription/handle-webhook`. answers 400 for a notification
 * that is not genuine, 503 while hubsome boots and 500 when applying it failed, so the provider sends it again
 */
export default function (app: Application) {
    app.post(`${paymentWebhookPath}/:payment_method_uuid`, readBody, async function (req: Request, res: Response) {
        if (core.boot.maintenanceMode) {
            return res.status(503).send("starting");
        }
        const paymentMethodUuid = String(req.params.payment_method_uuid ?? "");
        if (!/^[0-9a-f-]{36}$/i.test(paymentMethodUuid)) {
            return res.status(404).send("unknown payment method");
        }
        const headers: Record<string, string | string[] | undefined> = {};
        for (const [name, value] of Object.entries(req.headers)) {
            headers[name.toLowerCase()] = value;
        }
        const body = Buffer.isBuffer(req.body) ? req.body : Buffer.from("");
        try {
            const { result } = await hook["subscription/handle-webhook"](paymentMethodUuid, { headers, body });
            console.log(`[payment-webhook] ${paymentMethodUuid}: ${result.join("; ")}`);
            return res.status(200).json({ result });
        } catch (error) {
            const message = String(error);
            // a notification that does not prove itself - sending it again would not help
            if (/not verified|signature|tolerated time|not found|has no (webhook|secret)|of type|no subscriptions/i.test(message)) {
                console.log(`[payment-webhook] ${paymentMethodUuid} rejected: ${message}`);
                return res.status(400).send("rejected");
            }
            console.error(`[payment-webhook] ${paymentMethodUuid} failed`, error);
            return res.status(500).send("error");
        }
    });
}

import type { ResourceUUID } from "@src/types/index.js";

import crypto from "crypto";

import { getStripeMethod } from "./shared.js";

export interface StripeWebhookEvent {
    id: string;
    /** e.g. checkout.session.completed, customer.subscription.updated or invoice.paid */
    type: string;
    created: number;
    livemode: boolean;
    data: { 
        object: Record<string, any>; 
        previous_attributes?: Record<string, any> 
    };
}

/** how old a notification may be - stripe's own libraries use the same five minutes against replays */
const toleranceSecond = 300;

/**
 * verifies a webhook notification of stripe by its signature (`stripe-signature`: the time `t` and one or
 * more `v1`, a sha256 hmac of `{t}.{body}` with the signing secret of the endpoint) and returns its event -
 * throws when it is not genuine. needs the exact bytes of the body as stripe sent them
 */
export default function (
    request: { headers: Record<string, string | string[] | undefined>; body: string | Buffer },
    paymentMethodUuid?: ResourceUUID | null
): StripeWebhookEvent {
    const paymentMethod = getStripeMethod(paymentMethodUuid);
    const secret = paymentMethod.config.webhook_secret;
    if (!secret) {
        throw "the stripe payment method has no webhook signing secret - add the whsec_… of the endpoint in the stripe dashboard";
    }
    const headerValue = request.headers["stripe-signature"];
    const header = Array.isArray(headerValue) ? headerValue[0] : headerValue;
    if (!header) {
        throw "stripe webhook without signature";
    }
    let timestamp: number | null = null;
    const signature: string[] = [];
    for (const part of header.split(",")) {
        const [key, value] = part.split("=", 2);
        if (key === "t") {
            timestamp = Number(value);
        } else if (key === "v1" && value) {
            signature.push(value);
        }
    }
    if (!timestamp || signature.length === 0) {
        throw "stripe webhook with a malformed signature";
    }
    if (Math.abs(Date.now() / 1000 - timestamp) > toleranceSecond) {
        throw "stripe webhook outside of the tolerated time";
    }
    const body = Buffer.isBuffer(request.body) ? request.body : Buffer.from(request.body, "utf8");
    const expected = crypto.createHmac("sha256", secret)
        .update(Buffer.concat([Buffer.from(`${timestamp}.`, "utf8"), body]))
        .digest();
    const valid = signature.some(function (item) {
        const given = Buffer.from(item, "hex");
        return given.length === expected.length && crypto.timingSafeEqual(given, expected);
    });
    if (!valid) {
        throw "stripe webhook not verified: signature mismatch";
    }
    return JSON.parse(body.toString("utf8")) as StripeWebhookEvent;
}

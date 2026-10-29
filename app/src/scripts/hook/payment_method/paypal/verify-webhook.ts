import type { ResourceUUID } from "@src/types/index.js";

import { getPaymentMethodData } from "./get-access-token.js";
import { paypalRequest } from "./request.js";

export interface PaypalWebhookEvent {
    id: string;
    /** e.g. BILLING.SUBSCRIPTION.ACTIVATED or PAYMENT.SALE.COMPLETED */
    event_type: string;
    resource_type?: string;
    resource: Record<string, any>;
    create_time?: string;
}

/**
 * verifies a webhook notification of paypal with paypal itself (`verify-webhook-signature`) and
 * returns its event - throws when it is not genuine. needs the webhook id of the payment method
 * (`config.webhook_id`); `headers` are the headers of the request, their names in lower case
 */
export default async function (
    request: { headers: Record<string, string | string[] | undefined>; body: string | Record<string, any> },
    paymentMethodUuid?: ResourceUUID
): Promise<PaypalWebhookEvent> {
    const paymentMethod = getPaymentMethodData(paymentMethodUuid);
    const webhookId = paymentMethod.config?.webhook_id;
    if (!webhookId) {
        throw "the paypal payment method has no webhook id - add the one of the paypal developer dashboard";
    }
    const event = (typeof request.body === "string" ? JSON.parse(request.body) : request.body) as PaypalWebhookEvent;
    const header = (name: string) => {
        const value = request.headers[name];
        return Array.isArray(value) ? value[0] : value;
    };
    const result = await paypalRequest<{ verification_status: string }>("/v1/notifications/verify-webhook-signature", {
        method: "POST",
        payment_method_uuid: paymentMethod.uuid,
        body: {
            auth_algo: header("paypal-auth-algo"),
            cert_url: header("paypal-cert-url"),
            transmission_id: header("paypal-transmission-id"),
            transmission_sig: header("paypal-transmission-sig"),
            transmission_time: header("paypal-transmission-time"),
            webhook_id: webhookId,
            webhook_event: event
        }
    });
    if (result.verification_status !== "SUCCESS") {
        throw `paypal webhook not verified: ${result.verification_status}`;
    }
    return event;
}

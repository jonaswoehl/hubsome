import type { ResourceUUID } from "@src/types/index.js";

import { paypalRequest } from "./request.js";

/**
 * cancels a subscription at paypal - no further payments are taken, what was paid stays paid
 */
export default async function (subscriptionId: string, reason: string, paymentMethodUuid?: ResourceUUID): Promise<void> {
    if (!/^[A-Z0-9-]+$/i.test(subscriptionId ?? "")) {
        throw "invalid paypal subscription id";
    }
    await paypalRequest(`/v1/billing/subscriptions/${subscriptionId}/cancel`, {
        method: "POST",
        payment_method_uuid: paymentMethodUuid,
        body: { reason: (reason || "cancelled").slice(0, 128) }
    });
}

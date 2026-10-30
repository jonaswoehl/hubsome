import type { ResourceUUID } from "@src/types/index.js";

import { stripeRequest } from "./shared.js";

/**
 * cancels a subscription at stripe. by default at the end of the period that is paid, like paypal - no
 * further payments are taken, what was paid stays paid. `immediately` ends it right away
 */
export default async function (
    subscriptionId: string,
    options: { 
        payment_method_uuid?: ResourceUUID | null; 
        immediately?: boolean; 
        reason?: string 
    } = {}
): Promise<void> {
    if (!/^sub_[A-Za-z0-9]+$/.test(subscriptionId ?? "")) {
        throw "invalid stripe subscription id";
    }
    if (options.immediately) {
        await stripeRequest(`/v1/subscriptions/${subscriptionId}`, { method: "DELETE", payment_method_uuid: options.payment_method_uuid });
        return;
    }
    await stripeRequest(`/v1/subscriptions/${subscriptionId}`, {
        method: "POST",
        payment_method_uuid: options.payment_method_uuid,
        param: {
            cancel_at_period_end: true,
            ...(options.reason ? { metadata: { hubsome_cancel_reason: options.reason.slice(0, 500) } } : {})
        }
    });
}

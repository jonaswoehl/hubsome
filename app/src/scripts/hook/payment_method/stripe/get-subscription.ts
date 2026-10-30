import type { ResourceUUID } from "@src/types/index.js";

import { stripeRequest } from "./shared.js";

/** 
 * what stripe tells about a subscription - the fields a caller needs, the rest as stripe sends it 
 */
export interface StripeSubscription {
    id: string;
    /** incomplete, incomplete_expired, trialing, active, past_due, canceled, unpaid or paused */
    status: string;
    customer: string;
    cancel_at_period_end: boolean;
    /** the end of the period that is paid - on the subscription in older api versions, on its items in newer */
    current_period_end?: number;
    items: { data: { price: { id: string }; current_period_end?: number }[] };
    metadata: Record<string, string>;
    [key: string]: unknown;
}

export default async function (subscriptionId: string, paymentMethodUuid?: ResourceUUID | null): Promise<StripeSubscription> {
    if (!/^sub_[A-Za-z0-9]+$/.test(subscriptionId ?? "")) {
        throw "invalid stripe subscription id";
    }
    return stripeRequest<StripeSubscription>(`/v1/subscriptions/${subscriptionId}`, { payment_method_uuid: paymentMethodUuid });
}

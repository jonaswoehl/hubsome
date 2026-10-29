import type { ResourceUUID } from "@src/types/index.js";

import { paypalRequest } from "./request.js";

/** what paypal tells about a subscription - the fields a caller needs, the rest as paypal sends it */
export interface PaypalSubscription {
    id: string;
    /** APPROVAL_PENDING, APPROVED, ACTIVE, SUSPENDED, CANCELLED or EXPIRED */
    status: string;
    plan_id: string;
    /** what the subscription was created with, e.g. the uuid of a member */
    custom_id?: string;
    start_time?: string;
    billing_info?: {
        next_billing_time?: string;
        last_payment?: { amount: { value: string; currency_code: string }; time: string };
        failed_payments_count?: number;
    };
    subscriber?: { email_address?: string; payer_id?: string };
    [key: string]: unknown;
}

export default async function (subscriptionId: string, paymentMethodUuid?: ResourceUUID): Promise<PaypalSubscription> {
    if (!/^[A-Z0-9-]+$/i.test(subscriptionId ?? "")) {
        throw "invalid paypal subscription id";
    }
    return paypalRequest<PaypalSubscription>(`/v1/billing/subscriptions/${subscriptionId}`, { payment_method_uuid: paymentMethodUuid });
}

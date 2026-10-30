import type { ResourceUUID } from "@src/types/index.js";

import { stripeRequest } from "./shared.js";

/** 
 * a checkout of stripe - e.g. to look up the subscription it created when the subscriber came back 
 */
export default async function (checkoutId: string, paymentMethodUuid?: ResourceUUID | null): Promise<Record<string, any>> {
    if (!/^cs_[A-Za-z0-9_]+$/.test(checkoutId ?? "")) {
        throw "invalid stripe checkout id";
    }
    return stripeRequest(`/v1/checkout/sessions/${checkoutId}`, { payment_method_uuid: paymentMethodUuid });
}

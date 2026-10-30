import type { ResourceUUID } from "@src/types/index.js";

import { stripeRequest } from "./shared.js";
import type { StripeCheckout } from "./create-checkout.js";

/**
 * a checkout of stripe for a subscription of a price: the subscriber approves it on the page of stripe and
 * comes back to `success_url` or `cancel_url`. `reference` (the uuid of the subscription in hubsome) goes
 * along with the checkout and the subscription, so every notification of stripe finds it again
 */
export default async function (options: {
    payment_method_uuid?: ResourceUUID | null;
    price_id: string;
    reference: string;
    success_url: string;
    cancel_url: string;
    customer_email?: string | null;
}): Promise<StripeCheckout> {
    const session = await stripeRequest<{ id: string; url: string }>("/v1/checkout/sessions", {
        method: "POST",
        payment_method_uuid: options.payment_method_uuid,
        param: {
            mode: "subscription",
            success_url: options.success_url,
            cancel_url: options.cancel_url,
            client_reference_id: options.reference,
            customer_email: options.customer_email ?? null,
            line_items: [{ price: options.price_id, quantity: 1 }],
            metadata: { hubsome_subscription: options.reference },
            subscription_data: { metadata: { hubsome_subscription: options.reference } }
        }
    });
    return { id: session.id, url: session.url };
}

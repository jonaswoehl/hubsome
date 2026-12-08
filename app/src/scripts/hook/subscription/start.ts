import type { ResourceIdentifier, ResourceUUID, Subscription, SubscriptionInterval } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import check from "@src/scripts/hook/article/stock/check.js";
import { getProvider, type ProviderCheckout } from "./provider.js";

export interface SubscriptionStartOption {
    article_uuid: ResourceUUID;
    payment_method_uuid: ResourceUUID;
    /** who subscribes, e.g. member */
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    interval_unit?: SubscriptionInterval;
    interval_count?: number;
    /** the name of the plan at the provider, the name of the article by default */
    name?: string;
    /** where a page of the provider (stripe) sends the subscriber back to - required there */
    success_url?: string | null;
    cancel_url?: string | null;
    customer_email?: string | null;
    created_by?: string | null;
}

/**
 * starts a subscription of an article for a subscriber: records it as `pending` in hubsome and returns how
 * the subscriber approves it at the provider - the plan and the reference for the button of paypal, or the
 * page of stripe to send the subscriber to. it turns `active` once the provider reports it (the webhook of
 * the payment method) or `subscription/confirm` read it. a pending subscription of the same subscriber,
 * article and payment method is used again, so an aborted try leaves no second one behind
 */
export default async function (option: SubscriptionStartOption): Promise<{ subscription: Subscription; checkout: ProviderCheckout }> {
    const { paymentMethod, provider } = getProvider(option.payment_method_uuid);
    if (!paymentMethod.active) {
        throw `payment method ${paymentMethod.name ?? paymentMethod.code} is not active`;
    }
    // a sold out article can not be subscribed to - the renewals of running subscriptions are not stopped
    check([{ uuid: option.article_uuid, amount: 1 }]);
    const plan = await hook["subscription/ensure-plan"](option.article_uuid, paymentMethod.uuid, {
        ...(option.interval_unit ? { interval_unit: option.interval_unit } : {}),
        ...(option.interval_count ? { interval_count: option.interval_count } : {}),
        ...(option.name ? { name: option.name } : {}),
        created_by: option.created_by ?? null
    });
    const pending = hook["subscription/get-by-resource"](option.resource, option.resource_uuid, option.article_uuid)
        .find(item => item.status === "pending" && item.payment_method_uuid === paymentMethod.uuid && !item.external_id);
    const subscription = pending
        ? await hook["subscription/update"]({ uuid: pending.uuid, config: { ...(pending.config ?? {}), plan_id: plan.external_id }, updated_by: option.created_by ?? "core" })
        : await hook["subscription/create"]({
            payment_method_uuid: paymentMethod.uuid,
            article_uuid: option.article_uuid,
            resource: option.resource,
            resource_uuid: option.resource_uuid,
            status: "pending",
            config: { plan_id: plan.external_id },
            created_by: option.created_by ?? "core"
        });
    const checkout = await provider.createCheckout(paymentMethod, {
        plan_id: plan.external_id,
        reference: subscription.uuid,
        success_url: option.success_url ?? null,
        cancel_url: option.cancel_url ?? null,
        customer_email: option.customer_email ?? null
    });
    if (checkout.provider === "stripe") {
        await hook["subscription/update"]({ uuid: subscription.uuid, config: { ...(subscription.config ?? {}), checkout_id: checkout.id }, updated_by: option.created_by ?? "core" });
    }
    return { 
        subscription: hook["subscription/get"](subscription.uuid)!, 
        checkout 
    };
}

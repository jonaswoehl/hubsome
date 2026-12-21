import type { Cart, Country, Order, Payment, ResourceUUID, Subscription } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { getProvider, type ProviderNotice } from "./provider.js";
import { getSubscription } from "./shared.js";

export interface WebhookResult {
    /** what each notice of the notification led to, e.g. "subscription 4f… active" */
    result: string[];
}

/** whether a payment of the provider was recorded already - providers send a notification more than once */
function isPaymentRecorded(paymentMethodUuid: ResourceUUID, paymentId: string): boolean {
    return (core.cache.core.get<Payment>("payment") ?? [])
        .some(item => item.payment_method_uuid === paymentMethodUuid && (item.config as { payment_id?: string } | null)?.payment_id === paymentId);
}

function findSubscription(paymentMethodUuid: ResourceUUID, externalId: string, reference: string | null): Subscription | null {
    const all = core.cache.core.get<Subscription>("subscription") ?? [];
    return all.find(item => item.payment_method_uuid === paymentMethodUuid && item.external_id === externalId)
        ?? (reference ? all.find(item => item.uuid === reference && item.payment_method_uuid === paymentMethodUuid) ?? null : null);
}

/**
 * the subscription of hubsome a subscription of the provider belongs to: by its id there, by the reference
 * the notification names, or else by the reference the provider keeps with it - a notification may arrive
 * before the one that linked the two
 */
async function locateSubscription(
    paymentMethodUuid: ResourceUUID,
    externalId: string,
    reference: string | null,
    readReference: () => Promise<string | null>
): Promise<Subscription | null> {
    const found = findSubscription(paymentMethodUuid, externalId, reference);
    if (found) {
        return found;
    }
    const remoteReference = await readReference().catch(() => null);
    return remoteReference ? findSubscription(paymentMethodUuid, externalId, remoteReference) : null;
}

/** an order of the article of a subscription and its payment - one per payment of the provider */
async function recordSubscriptionPayment(
    subscription: Subscription,
    payment: { id: string; amount: number; payer: string | null }
): Promise<string> {
    if (isPaymentRecorded(subscription.payment_method_uuid, payment.id)) {
        return `payment ${payment.id} known`;
    }
    const order = await hook["order/create"]({
        resource: subscription.resource,
        resource_uuid: subscription.resource_uuid,
        status: "confirmed",
        source: "core",
        created_by: "core"
    } as unknown as Order, [subscription.article_uuid], {
        // paid already - the stock is reduced, but a renewal is never stopped by it
        stock: "oversell"
    });
    await hook["payment/create"](order.uuid, {
        payment_method_uuid: subscription.payment_method_uuid,
        amount: payment.amount,
        // the subscription, who paid and the payment of this period
        config: { order_id: subscription.external_id ?? subscription.uuid, payer_id: payment.payer ?? "", payment_id: payment.id },
        created_by: "core"
    });
    return `payment ${payment.id} recorded`;
}

/** the order of a cart paid through a checkout of the provider (stripe) - one per payment */
async function recordCheckoutPayment(paymentMethodUuid: ResourceUUID, notice: Extract<ProviderNotice, { kind: "checkout_payment" }>): Promise<string> {
    if (isPaymentRecorded(paymentMethodUuid, notice.payment_id)) {
        return `payment ${notice.payment_id} known`;
    }
    const cart = await hook["cart/get"](notice.cart_uuid) as Cart | null;
    if (!cart) {
        throw `cart ${notice.cart_uuid} of checkout ${notice.checkout_id} not found`;
    }
    const country = notice.address?.country
        ? core.cache.core.getResourceByKey<Country>("country", "iso_code_a2", notice.address.country.toLowerCase())
        : null;
    const address = {
        street: [notice.address?.line1, notice.address?.line2].filter(Boolean).join(", ") || null,
        city: notice.address?.city ?? null,
        postal_code: notice.address?.postal_code ?? null,
        country_uuid: country?.uuid ?? null
    };
    const order = await hook["order/create-from-cart"](cart.uuid, {
        resource: cart.resource,
        resource_uuid: cart.resource_uuid,
        shipment_street: address.street,
        shipment_city: address.city,
        shipment_postal_code: address.postal_code,
        shipment_country_uuid: address.country_uuid,
        invoice_street: address.street,
        invoice_city: address.city,
        invoice_postal_code: address.postal_code,
        invoice_country_uuid: address.country_uuid,
        invoice_name: notice.name,
        shipment_name: notice.name,
        email: notice.payer,
        locale: notice.locale,
        payment_method_uuid: paymentMethodUuid,
        status: "confirmed",
        source: "core"
    } as Parameters<typeof hook["order/create-from-cart"]>[1], {
        // paid at stripe before hubsome could check - an article sold beyond its stock marks the order as oversold
        stock: "oversell"
    });
    await hook["payment/create"](order.uuid, {
        payment_method_uuid: paymentMethodUuid,
        amount: notice.amount,
        config: { order_id: notice.checkout_id, payer_id: notice.payer ?? "", payment_id: notice.payment_id },
        created_by: "core"
    });
    return `order ${order.uuid} of checkout ${notice.checkout_id} recorded`;
}

/**
 * a notification of a payment provider at the webhook of its payment method (`/payment-webhook/{uuid}`):
 * checked with the provider, then the subscriptions it is about are read anew and their payments recorded
 * as orders and payments, a paid checkout of a cart becomes its order. throws when the notification is not
 * genuine - an error while applying it throws as well, so the provider sends it again later
 */
export default async function (
    paymentMethodUuid: ResourceUUID,
    request: { headers: Record<string, string | string[] | undefined>; body: Buffer | string }
): Promise<WebhookResult> {
    const { paymentMethod, provider } = getProvider(paymentMethodUuid);
    const body = Buffer.isBuffer(request.body) ? request.body : Buffer.from(request.body ?? "", "utf8");
    const notice = await provider.readWebhook(paymentMethod, { headers: request.headers, body });
    const readReference = (externalId: string) => async () => (await provider.getSubscription(paymentMethod, externalId)).reference;
    const result: string[] = [];
    for (const item of notice) {
        switch (item.kind) {
            case "ignored":
                result.push(`ignored: ${item.reason}`);
                break;
            case "subscription": {
                const subscription = await locateSubscription(paymentMethod.uuid, item.external_id, item.reference, readReference(item.external_id));
                if (!subscription) {
                    // e.g. a subscription created at the provider by hand, or by another system on the same account
                    result.push(`ignored: no subscription for ${item.external_id}`);
                    break;
                }
                const synced = await hook["subscription/sync"](subscription.uuid, item.external_id);
                result.push(`subscription ${synced.uuid} ${synced.status}`);
                break;
            }
            case "subscription_payment": {
                let subscription = await locateSubscription(paymentMethod.uuid, item.external_id, null, readReference(item.external_id));
                if (!subscription) {
                    result.push(`ignored: payment ${item.payment.id} of no subscription of hubsome (${item.external_id})`);
                    break;
                }
                if (!subscription.external_id) {
                    // linked now, so the order names the subscription of the provider
                    subscription = await hook["subscription/sync"](subscription.uuid, item.external_id);
                }
                result.push(await recordSubscriptionPayment(getSubscription(subscription.uuid) ?? subscription, item.payment));
                break;
            }
            case "checkout_payment":
                result.push(await recordCheckoutPayment(paymentMethod.uuid, item));
                break;
        }
    }
    return { result };
}

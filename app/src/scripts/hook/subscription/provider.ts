import type {
    PaymentMethod,
    PaymentMethodPaypalRaw,
    PaymentMethodStripeRaw,
    ResourceUUID,
    SubscriptionInterval,
    SubscriptionStatus
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

import paypalCreatePlan from "@src/scripts/hook/payment_method/paypal/create-plan.js";
import paypalGetSubscription from "@src/scripts/hook/payment_method/paypal/get-subscription.js";
import paypalCancelSubscription from "@src/scripts/hook/payment_method/paypal/cancel-subscription.js";
import paypalVerifyWebhook, { type PaypalWebhookEvent } from "@src/scripts/hook/payment_method/paypal/verify-webhook.js";
import stripeCreatePrice from "@src/scripts/hook/payment_method/stripe/create-price.js";
import stripeCreateSubscriptionCheckout from "@src/scripts/hook/payment_method/stripe/create-subscription-checkout.js";
import stripeGetSubscription, { type StripeSubscription } from "@src/scripts/hook/payment_method/stripe/get-subscription.js";
import stripeGetCheckout from "@src/scripts/hook/payment_method/stripe/get-checkout.js";
import stripeCancelSubscription from "@src/scripts/hook/payment_method/stripe/cancel-subscription.js";
import stripeVerifyWebhook, { type StripeWebhookEvent } from "@src/scripts/hook/payment_method/stripe/verify-webhook.js";
import { fromMinorUnit, isTestMode } from "@src/scripts/hook/payment_method/stripe/shared.js";

/**
 * what the subscriptions of hubsome need from a payment provider - each provider (paypal, stripe) maps its
 * own api and notifications onto these terms, so `subscription/*` works the same with all of them. a new
 * provider implements this interface and is added to `getProvider`
 */

/** a subscription as the provider reports it */
export interface ProviderSubscription {
    external_id: string;
    status: SubscriptionStatus;
    paid_until: Date | null;
    /** the plan or price it runs on */
    plan_id: string | null;
    /** what hubsome handed over when it was started - the uuid of the subscription in hubsome */
    reference: string | null;
    customer_id: string | null;
}

export interface ProviderPlan {
    external_id: string;
    product_id: string | null;
    price: number;
    currency: string;
    interval_unit: SubscriptionInterval;
    interval_count: number;
}

/** how the subscriber approves a subscription: a button of the provider on the page, or a page of the provider */
export type ProviderCheckout =
    | { provider: "paypal"; plan_id: string; custom_id: string }
    | { provider: "stripe"; id: string; url: string };

/** what a notification of the provider is about, in the terms of hubsome */
export type ProviderNotice =
    /** a subscription changed - hubsome reads its current state from the provider */
    | { kind: "subscription"; external_id: string; reference: string | null }
    /** a period of a subscription was paid */
    | { kind: "subscription_payment"; external_id: string; payment: { id: string; amount: number; payer: string | null } }
    /**
     * a one-time checkout of a cart was completed - paid (`paid`), nothing to pay (a voucher took off everything), or with
     * a payment that takes days (e.g. a direct debit), which a later notice of the same checkout reports as paid
     */
    | {
        kind: "checkout_payment";
        checkout_id: string;
        cart_uuid: string;
        paid: boolean;
        amount: number;
        payment_id: string;
        payer: string | null;
        /** the name the buyer gave at the provider */
        name: string | null;
        /** the language of the visitor who started the checkout */
        locale: string | null;
        address: { line1?: string | null; line2?: string | null; postal_code?: string | null; city?: string | null; country?: string | null } | null;
    }
    /** a one-time checkout ended without a payment */
    | { kind: "checkout_ended"; checkout_id: string }
    | { kind: "ignored"; reason: string };

export interface PaymentProvider {
    /** where plans of this payment method live - a change (e.g. sandbox to live) needs new plans */
    getAccount(paymentMethod: PaymentMethod): string;
    createPlan(paymentMethod: PaymentMethod, articleUuid: ResourceUUID, option: { interval_unit: SubscriptionInterval; interval_count: number; name?: string }): Promise<ProviderPlan>;
    createCheckout(paymentMethod: PaymentMethod, option: { plan_id: string; reference: string; success_url?: string | null; cancel_url?: string | null; customer_email?: string | null }): Promise<ProviderCheckout>;
    getSubscription(paymentMethod: PaymentMethod, externalId: string): Promise<ProviderSubscription>;
    /** the id of the subscription a checkout created, if any - stripe hands back the checkout, paypal the subscription */
    resolveExternalId(paymentMethod: PaymentMethod, id: string): Promise<string>;
    cancel(paymentMethod: PaymentMethod, externalId: string, option: { immediately: boolean; reason: string }): Promise<void>;
    /** checks a notification and returns what it is about - throws when it is not genuine */
    readWebhook(paymentMethod: PaymentMethod, request: { headers: Record<string, string | string[] | undefined>; body: Buffer }): Promise<ProviderNotice[]>;
}

function toDate(value: string | number | null | undefined): Date | null {
    if (value === null || value === undefined || value === "") {
        return null;
    }
    const date = typeof value === "number" ? new Date(value * 1000) : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

// ---------- paypal

const paypalStatus: Record<string, SubscriptionStatus> = {
    APPROVAL_PENDING: "pending",
    APPROVED: "active",
    ACTIVE: "active",
    SUSPENDED: "suspended",
    CANCELLED: "cancelled",
    EXPIRED: "expired"
};

const paypal: PaymentProvider = {
    getAccount(paymentMethod) {
        const config = (paymentMethod as PaymentMethod<PaymentMethodPaypalRaw>).config;
        return `${config?.sandbox ? "sandbox" : "live"}:${config?.client_id ?? ""}`;
    },
    async createPlan(paymentMethod, articleUuid, option) {
        const plan = await paypalCreatePlan(articleUuid, {
            payment_method_uuid: paymentMethod.uuid,
            interval_unit: option.interval_unit.toUpperCase() as "DAY" | "WEEK" | "MONTH" | "YEAR",
            interval_count: option.interval_count,
            ...(option.name ? { name: option.name } : {})
        });
        return {
            external_id: plan.plan_id,
            product_id: plan.product_id,
            price: plan.price,
            currency: plan.currency.toLowerCase(),
            interval_unit: option.interval_unit,
            interval_count: option.interval_count
        };
    },
    async createCheckout(paymentMethod, option) {
        // the button of paypal on the page creates the subscription - see `{{paypal "button_subscription"}}`
        return { provider: "paypal", plan_id: option.plan_id, custom_id: option.reference };
    },
    async getSubscription(paymentMethod, externalId) {
        const subscription = await paypalGetSubscription(externalId, paymentMethod.uuid);
        return {
            external_id: subscription.id,
            status: paypalStatus[subscription.status] ?? "pending",
            // a cancelled subscription has no next billing - its paid time is kept by hubsome
            paid_until: toDate(subscription.billing_info?.next_billing_time),
            plan_id: subscription.plan_id ?? null,
            reference: typeof subscription.custom_id === "string" ? subscription.custom_id : null,
            customer_id: subscription.subscriber?.payer_id ?? null
        };
    },
    async resolveExternalId(paymentMethod, id) {
        return id;
    },
    async cancel(paymentMethod, externalId, option) {
        // paypal knows no end of period - a cancelled subscription takes no further payments, what was paid stays paid
        await paypalCancelSubscription(externalId, option.reason, paymentMethod.uuid);
    },
    async readWebhook(paymentMethod, request) {
        const event: PaypalWebhookEvent = await paypalVerifyWebhook(
            { headers: request.headers, body: request.body.toString("utf8") },
            paymentMethod.uuid
        );
        const resource = event.resource ?? {};
        if (event.event_type.startsWith("BILLING.SUBSCRIPTION.") && typeof resource.id === "string") {
            return [{ kind: "subscription", external_id: resource.id, reference: typeof resource.custom_id === "string" ? resource.custom_id : null }];
        }
        if (event.event_type === "PAYMENT.SALE.COMPLETED" && typeof resource.billing_agreement_id === "string") {
            return [
                {
                    kind: "subscription_payment",
                    external_id: resource.billing_agreement_id,
                    payment: {
                        id: String(resource.id),
                        amount: Number(resource.amount?.total ?? resource.amount?.value ?? 0),
                        payer: typeof resource.payer_id === "string" ? resource.payer_id : null
                    }
                },
                { kind: "subscription", external_id: resource.billing_agreement_id, reference: null }
            ];
        }
        // one-time orders of paypal are captured on the page, see socket/frontend
        return [{ kind: "ignored", reason: event.event_type }];
    }
};

// ---------- stripe

function getStripeStatus(subscription: StripeSubscription): SubscriptionStatus {
    switch (subscription.status) {
        case "trialing":
        case "active":
            return subscription.cancel_at_period_end ? "cancelled" : "active";
        case "past_due":
        case "unpaid":
        case "paused":
            return "suspended";
        case "canceled":
        case "incomplete_expired":
            return "expired";
        default:
            return "pending";
    }
}

/** the subscription an invoice belongs to - where stripe names it depends on the api version */
function getInvoiceSubscription(invoice: Record<string, any>): string | null {
    const candidate = invoice.subscription
        ?? invoice.parent?.subscription_details?.subscription
        ?? invoice.lines?.data?.[0]?.parent?.subscription_item_details?.subscription
        ?? invoice.lines?.data?.[0]?.subscription;
    if (typeof candidate === "string") {
        return candidate;
    }
    return typeof candidate?.id === "string" ? candidate.id : null;
}

const stripe: PaymentProvider = {
    getAccount(paymentMethod) {
        const method = paymentMethod as PaymentMethod<PaymentMethodStripeRaw>;
        return `${isTestMode(method) ? "test" : "live"}:${method.config?.publishable_key ?? ""}`;
    },
    async createPlan(paymentMethod, articleUuid, option) {
        const price = await stripeCreatePrice(articleUuid, {
            payment_method_uuid: paymentMethod.uuid,
            interval_unit: option.interval_unit,
            interval_count: option.interval_count,
            ...(option.name ? { name: option.name } : {})
        });
        return {
            external_id: price.price_id,
            product_id: price.product_id,
            price: price.price,
            currency: price.currency,
            interval_unit: price.interval_unit,
            interval_count: price.interval_count
        };
    },
    async createCheckout(paymentMethod, option) {
        if (!option.success_url || !option.cancel_url) {
            throw "a subscription with stripe needs a success_url and a cancel_url to come back to";
        }
        const checkout = await stripeCreateSubscriptionCheckout({
            payment_method_uuid: paymentMethod.uuid,
            price_id: option.plan_id,
            reference: option.reference,
            success_url: option.success_url,
            cancel_url: option.cancel_url,
            customer_email: option.customer_email ?? null
        });
        return { provider: "stripe", id: checkout.id, url: checkout.url };
    },
    async getSubscription(paymentMethod, externalId) {
        const subscription = await stripeGetSubscription(externalId, paymentMethod.uuid);
        const item = subscription.items?.data?.[0];
        return {
            external_id: subscription.id,
            status: getStripeStatus(subscription),
            paid_until: toDate(subscription.current_period_end ?? item?.current_period_end ?? null),
            plan_id: item?.price?.id ?? null,
            reference: subscription.metadata?.hubsome_subscription ?? null,
            customer_id: typeof subscription.customer === "string" ? subscription.customer : null
        };
    },
    async resolveExternalId(paymentMethod, id) {
        if (id.startsWith("sub_")) {
            return id;
        }
        const checkout = await stripeGetCheckout(id, paymentMethod.uuid);
        const subscription = typeof checkout.subscription === "string" ? checkout.subscription : checkout.subscription?.id;
        if (!subscription) {
            throw "the checkout has no subscription (yet)";
        }
        return subscription;
    },
    async cancel(paymentMethod, externalId, option) {
        await stripeCancelSubscription(externalId, { payment_method_uuid: paymentMethod.uuid, immediately: option.immediately, reason: option.reason });
    },
    async readWebhook(paymentMethod, request) {
        const event: StripeWebhookEvent = stripeVerifyWebhook({ headers: request.headers, body: request.body }, paymentMethod.uuid);
        const object = event.data?.object ?? {};
        switch (event.type) {
            case "checkout.session.completed":
            case "checkout.session.async_payment_succeeded":
                if (object.mode === "subscription" && typeof object.subscription === "string") {
                    return [{ kind: "subscription", external_id: object.subscription, reference: object.client_reference_id ?? object.metadata?.hubsome_subscription ?? null }];
                }
                if (object.mode === "payment") {
                    const cartUuid = object.metadata?.hubsome_cart ?? object.client_reference_id;
                    if (typeof cartUuid !== "string") {
                        return [{ kind: "ignored", reason: "checkout without a cart of hubsome" }];
                    }
                    const address = object.customer_details?.address ?? null;
                    return [{
                        kind: "checkout_payment",
                        checkout_id: object.id,
                        cart_uuid: cartUuid,
                        paid: object.payment_status === "paid" || object.payment_status === "no_payment_required",
                        amount: fromMinorUnit(object.amount_total),
                        payment_id: typeof object.payment_intent === "string" ? object.payment_intent : object.id,
                        payer: object.customer_details?.email ?? null,
                        name: object.customer_details?.name ?? null,
                        locale: typeof object.metadata?.hubsome_locale === "string" ? object.metadata.hubsome_locale : null,
                        address: address ? { line1: address.line1, line2: address.line2, postal_code: address.postal_code, city: address.city, country: address.country } : null
                    }];
                }
                return [{ kind: "ignored", reason: `${event.type} not paid yet` }];
            case "checkout.session.expired":
            case "checkout.session.async_payment_failed":
                return [{ kind: "checkout_ended", checkout_id: String(object.id) }];
            case "customer.subscription.created":
            case "customer.subscription.updated":
            case "customer.subscription.deleted":
            case "customer.subscription.paused":
            case "customer.subscription.resumed":
                return [{ kind: "subscription", external_id: object.id, reference: object.metadata?.hubsome_subscription ?? null }];
            case "invoice.paid":
            case "invoice.payment_succeeded": {
                const subscription = getInvoiceSubscription(object);
                if (!subscription || Number(object.amount_paid ?? 0) <= 0) {
                    return [{ kind: "ignored", reason: `${event.type} without a subscription or amount` }];
                }
                return [
                    {
                        kind: "subscription_payment",
                        external_id: subscription,
                        payment: { id: String(object.id), amount: fromMinorUnit(object.amount_paid), payer: typeof object.customer === "string" ? object.customer : null }
                    },
                    { kind: "subscription", external_id: subscription, reference: null }
                ];
            }
            case "invoice.payment_failed": {
                const subscription = getInvoiceSubscription(object);
                return subscription
                    ? [{ kind: "subscription", external_id: subscription, reference: null }]
                    : [{ kind: "ignored", reason: event.type }];
            }
            default:
                return [{ kind: "ignored", reason: event.type }];
        }
    }
};

const providerAll: Record<string, PaymentProvider> = { paypal, stripe };

/** the payment method of a uuid and the provider of its type - throws when the type has no subscriptions */
export function getProvider(paymentMethodUuid: ResourceUUID): { paymentMethod: PaymentMethod; provider: PaymentProvider } {
    const paymentMethod = core.cache.core.get<PaymentMethod>("payment_method")?.find(item => item.uuid === paymentMethodUuid);
    if (!paymentMethod) {
        throw `payment method ${paymentMethodUuid} not found`;
    }
    const provider = providerAll[paymentMethod.type];
    if (!provider) {
        throw `payment method ${paymentMethod.name ?? paymentMethod.code} of type ${paymentMethod.type} has no subscriptions and no webhook`;
    }
    return { paymentMethod, provider };
}

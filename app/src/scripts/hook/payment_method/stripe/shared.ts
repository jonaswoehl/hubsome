import type { PaymentMethod, PaymentMethodStripeRaw, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/**
 * the stripe payment method of a uuid - or the first active one of type stripe when none is given. throws
 * when there is none, or it lacks its secret key
 */
export function getStripeMethod(paymentMethodUuid?: ResourceUUID | null): PaymentMethod<PaymentMethodStripeRaw> {
    const all = core.cache.core.get<PaymentMethod>("payment_method") ?? [];
    const method = paymentMethodUuid
        ? all.find(item => item.uuid === paymentMethodUuid)
        : all.find(item => item.type === "stripe" && item.active);
    if (!method) {
        throw paymentMethodUuid ? `payment method ${paymentMethodUuid} not found` : "no active stripe payment method";
    }
    if (method.type !== "stripe") {
        throw `payment method ${method.uuid} is of type ${method.type}; must be of type stripe`;
    }
    if (!method.config?.secret_key) {
        throw "the stripe payment method has no secret key";
    }
    return method as PaymentMethod<PaymentMethodStripeRaw>;
}

/** whether a stripe payment method runs on test keys */
export function isTestMode(paymentMethod: PaymentMethod<PaymentMethodStripeRaw>): boolean {
    return /_test_/.test(paymentMethod.config?.secret_key ?? "");
}

type StripeParamValue = string | number | boolean | null | undefined | StripeParam | StripeParamValue[];
interface StripeParam {
    [key: string]: StripeParamValue;
}

/**
 * the form encoding the api of stripe takes: nested objects and lists in brackets, e.g.
 * `line_items[0][price_data][currency]=eur` - null and undefined are left out
 */
export function encodeForm(param: StripeParam): string {
    const pair: string[] = [];
    const add = (key: string, value: StripeParamValue) => {
        if (value === null || value === undefined) {
            return;
        }
        if (Array.isArray(value)) {
            value.forEach((item, index) => add(`${key}[${index}]`, item));
            return;
        }
        if (typeof value === "object") {
            for (const [name, item] of Object.entries(value)) {
                add(`${key}[${name}]`, item);
            }
            return;
        }
        pair.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
    };
    for (const [name, value] of Object.entries(param)) {
        add(name, value);
    }
    return pair.join("&");
}

/**
 * a call of the api of stripe with the secret key of the payment method - throws the error stripe answers
 * with, so a caller sees why (e.g. `resource_missing`)
 */
export async function stripeRequest<T = Record<string, any>>(
    path: string,
    options: { method?: "GET" | "POST" | "DELETE"; param?: StripeParam | undefined; payment_method_uuid?: ResourceUUID | null | undefined } = {}
): Promise<T> {
    const paymentMethod = getStripeMethod(options.payment_method_uuid);
    const method = options.method ?? "GET";
    const body = options.param ? encodeForm(options.param) : "";
    const url = `https://api.stripe.com${path}${method === "GET" && body ? `?${body}` : ""}`;
    const response = await fetch(url, {
        method,
        headers: {
            Authorization: `Bearer ${paymentMethod.config.secret_key}`,
            "Content-Type": "application/x-www-form-urlencoded"
        },
        ...(method !== "GET" && body ? { body } : {})
    });
    const data = await response.json().catch(() => ({})) as Record<string, any>;
    if (!response.ok) {
        throw `stripe ${method} ${path} failed with ${response.status}: ${data.error?.code ?? ""} ${data.error?.message ?? ""}`.trim();
    }
    return data as T;
}

/** an amount in the smallest unit of its currency, as stripe takes it - cents for euro */
export function toMinorUnit(amount: number): number {
    return Math.round(amount * 100);
}

export function fromMinorUnit(amount: number | null | undefined): number {
    return Math.round(Number(amount ?? 0)) / 100;
}

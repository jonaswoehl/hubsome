import type {
    PaymentMethod,
    PaymentMethodPaypalRaw,
    ResourceUUID
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/**
 * @returns the paypal access token
 */
export default async function (
    paymentMethodUuid?: ResourceUUID
): Promise<string> {
    const paymentMethodData = getPaymentMethodData(paymentMethodUuid);
    if (paymentMethodData.type !== "paypal") {
        throw `requested payment method is of type ${paymentMethodData.type}; must be of type paypal`;
    }
    const authorizationString = Buffer.from(
        `${paymentMethodData.config.client_id}:${paymentMethodData.config.client_secret}`
    ).toString("base64");
    const response = await fetch(
        `${getApiURL(paymentMethodUuid)}/v1/oauth2/token`,
        {
            method: "POST",
            headers: {
                Authorization: `Basic ${authorizationString}`,
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: "grant_type=client_credentials"
        }
    );
    const data = (await response.json()) as Record<string, any>;
    return data.access_token;
}

export function getPaymentMethodData(
    /** defaults to the first payment method of type paypal, that could be found */
    paymentMethodUuid?: ResourceUUID
): PaymentMethod<PaymentMethodPaypalRaw> {
    if (!paymentMethodUuid) {
        const paymentMethods =
            core.cache.core.get<PaymentMethod>("payment_method");
        if (!paymentMethods) {
            throw "no payment method defined yet";
        }
        const defaultPayPal = paymentMethods.find(function (item) {
            return item.type === "paypal";
        });
        if (!defaultPayPal) {
            throw `no default paypal method found`;
        }
        paymentMethodUuid = defaultPayPal.uuid;
    }
    return core.cache.core.getResourceByKey<
        PaymentMethod<PaymentMethodPaypalRaw>
    >("payment_method", "uuid", paymentMethodUuid);
}

/**
 * @returns the paypal api endpoint matching the paypal account details
 */
export function getApiURL(paymentMethodUuid?: ResourceUUID) {
    const paymentMethodData = getPaymentMethodData(paymentMethodUuid);
    return `https://api-m${paymentMethodData.config?.sandbox ? ".sandbox" : ""}.paypal.com`;
}

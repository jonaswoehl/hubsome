import { getResourceByKey, get } from "../../../core/cache/core.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} paymentMethodUuid
 * @returns {Promise<string>} the paypal access token
 */
export default async function (paymentMethodUuid) {
    try {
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
        const data = await response.json();
        return data.access_token;
    } catch (error) {
        console.log(error);
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} [paymentMethodUuid] defaults to the first payment method of type paypal, that could be found
 * @returns {import("@hubsome/types").PaymentMethod}
 */
function getPaymentMethodData(paymentMethodUuid) {
    if (!paymentMethodUuid) {
        const paymentMethods = get("payment_method");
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
    return getResourceByKey("payment_method", "uuid", paymentMethodUuid);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} paymentMethodUuid
 * @returns {string} the paypal api endpoint matching the paypal account details
 */
function getApiURL(paymentMethodUuid) {
    const paymentMethodData = getPaymentMethodData(paymentMethodUuid);
    return `https://api-m${paymentMethodData.config.sandbox ? ".sandbox" : ""}.paypal.com`;
}

export { getPaymentMethodData, getApiURL };

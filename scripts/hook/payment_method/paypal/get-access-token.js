import { getResourceByKey, get } from "../../../core/cache/core.js";

export default async function(paymentMethodUuid) {
    try {
        const paymentMethodData = getPaymentMethodData(paymentMethodUuid);
        if (paymentMethodData.type !== "paypal") {
            throw `requested payment method is of type ${paymentMethodData.type}; must be of type paypal`
        }
        const authorizationString = Buffer.from(`${paymentMethodData.config.client_id}:${paymentMethodData.config.client_secret}`).toString("base64");
        const response = await fetch(`${getApiURL(paymentMethodUuid)}/v1/oauth2/token`, {
            method: "POST",
            headers: {
                "Authorization": `Basic ${authorizationString}`,
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: "grant_type=client_credentials"
        });
        const data = await response.json();
        return data.access_token
    } catch(error) {
        console.log(error)
        throw error
    }
}

function getPaymentMethodData(paymentMethodUuid) {
    if (!paymentMethodUuid) {
        const paymentMethods = get("payment_method");
        if (!paymentMethods) {
            throw "no payment method defined yet"
        }
        const defaultPayPal = paymentMethods.find(function(item) {
            return item.type === "paypal"
        });
        if (!defaultPayPal) {
            throw `no default paypal method found`
        }
        paymentMethodUuid = defaultPayPal.uuid
    }
    const paymentMethodData = getResourceByKey("payment_method", "uuid", paymentMethodUuid);
    return paymentMethodData
}

function getApiURL(paymentMethodUuid) {
    const paymentMethodData = getPaymentMethodData(paymentMethodUuid);
    return `https://api-m${paymentMethodData.config.sandbox ? ".sandbox" : ""}.paypal.com`
}

export {
    getPaymentMethodData,
    getApiURL
}
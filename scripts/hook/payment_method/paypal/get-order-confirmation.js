import getAccessToken from "./get-access-token.js";
import { getApiURL } from "./get-access-token.js";

export default async function(paypalOrderId, paymentMethodUuid) {
    console.log(arguments)
    const accessToken = await getAccessToken(paymentMethodUuid);
    const response = await fetch(`${getApiURL(paymentMethodUuid)}/v2/checkout/orders/${paypalOrderId}/capture`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${accessToken}`
        }
    });
    const data = await response.json();
    console.log(data)
    return data
}
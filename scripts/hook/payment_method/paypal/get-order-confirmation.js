import getAccessToken from "./get-access-token.js";
import { getApiURL } from "./get-access-token.js";

/**
 *
 * @param {string} paypalOrderId
 * @param {import("@hubsome/types").ResourceUUID} paymentMethodUuid
 * @tutorial {@link https://developer.paypal.com/docs/api/orders/v2/#orders_capture}
 * @returns {Promise<object>} the paypal order confirmation data
 */
export default async function (paypalOrderId, paymentMethodUuid) {
    const accessToken = await getAccessToken(paymentMethodUuid);
    const response = await fetch(
        `${getApiURL(paymentMethodUuid)}/v2/checkout/orders/${paypalOrderId}/capture`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`
            }
        }
    );
    const data = await response.json();
    return data;
}

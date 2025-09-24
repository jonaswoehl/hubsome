import type { ResourceUUID } from "@src/types/index.js";

import getAccessToken, {
    getApiURL
} from "@src/scripts/hook/payment_method/paypal/get-access-token.js";

/**
 * @tutorial {@link https://developer.paypal.com/docs/api/orders/v2/#orders_capture}
 * @returns the paypal order confirmation data
 */
export default async function (
    paypalOrderId: string,
    paymentMethodUuid?: ResourceUUID
): Promise<Record<string, any>> {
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
    const data = (await response.json()) as Record<string, any>;
    return data;
}

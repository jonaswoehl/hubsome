import getAccessToken from "./get-access-token.js";
import { getApiURL } from "./get-access-token.js";
import { getResourceByKey } from "../../../core/cache/core.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} cartUuid
 * @param {import("@hubsome/types").ResourceUUID} paymentMethodUuid
 * @returns {Promise<string>} the paypal order id
 */
export default async function (cartUuid, paymentMethodUuid) {
    const accessToken = await getAccessToken(paymentMethodUuid);
    const cartData = getResourceByKey("cart", "uuid", cartUuid);
    const response = await fetch(
        `${getApiURL(paymentMethodUuid)}/v2/checkout/orders`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({
                intent: "CAPTURE",
                purchase_units: [
                    {
                        description: "Vielen Dank für Ihren Einkauf",
                        amount: {
                            currency_code: "EUR",
                            value: cartData.total.gross.price_sales,
                            breakdown: {
                                item_total: {
                                    currency_code: "EUR",
                                    value: cartData.total.net.price_sales
                                },
                                tax_total: {
                                    currency_code: "EUR",
                                    value: parseFloat(
                                        (
                                            cartData.total.gross.price_sales -
                                            cartData.total.net.price_sales
                                        ).toFixed(2)
                                    )
                                }
                            },
                            items: cartData.article.map(function (item) {
                                return {
                                    name: item.name,
                                    description: item.description,
                                    unit_amount: {
                                        currency_code: "EUR",
                                        value: item.price_sales
                                    },
                                    tax: {
                                        currency_code: "EUR",
                                        value: parseFloat(
                                            (
                                                (item.price_sales *
                                                    item.tax_rate.rate) /
                                                100
                                            ).toFixed(2)
                                        )
                                    },
                                    quantity: item.amount
                                };
                            })
                        }
                    }
                ]
            })
        }
    );
    const data = await response.json();
    return data.id;
}

import type { Cart, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

import getAccessToken, {
    getApiURL
} from "@src/scripts/hook/payment_method/paypal/get-access-token.js";

/**
 * @returns the paypal order id
 */
export default async function (
    cartUuid: ResourceUUID,
    paymentMethodUuid?: ResourceUUID
): Promise<string> {
    const accessToken = await getAccessToken(paymentMethodUuid);
    const cartData = core.cache.core.getResourceByKey<Cart>(
        "cart",
        "uuid",
        cartUuid
    );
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
                            items:
                                cartData.article?.map(function (item) {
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
                                }) ?? null
                        }
                    }
                ]
            })
        }
    );
    const data = (await response.json()) as Record<string, any>;
    return data.id;
}

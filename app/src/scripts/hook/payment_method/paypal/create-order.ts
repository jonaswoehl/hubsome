import type { Cart, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { releaseCart } from "@src/scripts/hook/cart/reservation.js";
import { roundToCent } from "@src/scripts/shared/price.js";
import check from "@src/scripts/hook/article/stock/check.js";
import { fromArticle } from "@src/scripts/hook/article/stock/shared.js";

import getAccessToken, {
    getApiURL
} from "@src/scripts/hook/payment_method/paypal/get-access-token.js";

/**
 * throws a `StockError` (409) if an article of the cart can not be bought - before paypal is asked
 *
 * @returns the paypal order id
 */
export default async function (
    cartUuid: ResourceUUID,
    paymentMethodUuid?: ResourceUUID
): Promise<string> {
    const cartData = core.cache.core.getResourceByKey<Cart>(
        "cart",
        "uuid",
        cartUuid
    );
    // the buyer was at stripe first and pays another way now
    await releaseCart(cartUuid);
    check(fromArticle(cartData?.article));
    const subtotal = cartData.total.subtotal ?? cartData.total;
    const discount = cartData.total.discount ?? null;
    const accessToken = await getAccessToken(paymentMethodUuid);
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
                        description: "Thank you for your purchase",
                        amount: {
                            currency_code: "EUR",
                            value: cartData.total.gross.price_sales,
                            // before the discount: what the articles cost and their tax - then the voucher takes
                            // off what it takes off the gross, so the parts add up to what is paid
                            breakdown: {
                                item_total: {
                                    currency_code: "EUR",
                                    value: subtotal.net.price_sales
                                },
                                tax_total: {
                                    currency_code: "EUR",
                                    value: roundToCent(
                                        subtotal.gross.price_sales -
                                            subtotal.net.price_sales
                                    )
                                },
                                ...(discount
                                    ? {
                                          discount: {
                                              currency_code: "EUR",
                                              value: discount.gross
                                          }
                                      }
                                    : {})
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
                                            value: roundToCent(
                                                (item.price_sales *
                                                    item.tax_rate.rate) /
                                                    100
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

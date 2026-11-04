import type {
    ExtendableResource,
    Cart,
    Article,
    CartArticle,
    CartTotal,
    Setting,
    CartRaw,
    ResourceTable
} from "@types";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "article",
        code: "article"
    }
];

export async function extend(cartItem: CartRaw): Promise<Cart> {
    await database.shared.data.extend(cartItem, "cart", extendableResources);
    cartItem.article = sortByAmount(cartItem.article);
    cartItem.total = calculateTotal(cartItem.article);
    const issuer = await database[
        cartItem.resource as "guest" | "member"
    ].data.get(cartItem.resource_uuid);
    if (!issuer) {
        throw "can not identify cart issuer";
    }
    cartItem.issuer = issuer;
    const setting = core.cache.core.get<Setting>("setting");
    const coreBusinessUuid = setting.core.brand.business.uuid;
    if (coreBusinessUuid) {
        const businessData = await database.business.data.get(coreBusinessUuid);
        if (!businessData) {
            throw `can not find business with uuid ${coreBusinessUuid}`;
        }
        if (businessData.country_uuid) {
            const countryData = await database.country.data.get(
                businessData.country_uuid
            );
            if (!countryData) {
                throw `can not find country with uuid ${businessData.country_uuid}`;
            }
            const currencyData = await database.currency.data.get(
                countryData.currency_uuid
            );
            if (!currencyData) {
                throw `can not find currency with uuid ${countryData.currency_uuid}`;
            }
            cartItem.currency = currencyData;
        }
    }
    cartItem._resource = "cart";
    return cartItem as Cart;
}

export function calculateTotal(cartArticle: CartArticle[]): CartTotal {
    let priceNetSalesTotal = 0;
    let priceNetCostTotal = 0;
    let priceGrossSalesTotal = 0;
    if (cartArticle) {
        for (const cartArticleItem of cartArticle) {
            priceNetSalesTotal += cartArticleItem.total.net.price_sales;
            priceNetCostTotal += cartArticleItem.total.net.price_cost;
            priceGrossSalesTotal +=
                cartArticleItem.total.net.price_sales *
                (1 + cartArticleItem.tax_rate.rate / 100);
        }
    }
    return {
        amount: cartArticle ? getItemAmount(cartArticle) : 0,
        net: {
            price_sales: priceNetSalesTotal,
            price_cost: priceNetCostTotal,
            marge:
                priceNetSalesTotal && priceNetCostTotal
                    ? priceNetSalesTotal / priceNetCostTotal - 1
                    : 0
        },
        gross: {
            price_sales: parseFloat(priceGrossSalesTotal.toFixed(2))
        }
    };
}

export function getItemAmount(cartArticle: CartArticle[]): number {
    let itemAmount = 0;
    for (const cartArticleItem of cartArticle) {
        itemAmount += cartArticleItem.amount;
    }
    return itemAmount;
}

export function sortByAmount(cartArticle: Article[]): CartArticle[] | null {
    if (
        !cartArticle ||
        !Array.isArray(cartArticle) ||
        cartArticle.length === 0
    ) {
        return null;
    }
    const articleSorted = [];
    for (const cartArticleItem of cartArticle) {
        const index = articleSorted.findIndex(function (articleSortedItem) {
            return (
                cartArticleItem.uuid === articleSortedItem.uuid &&
                (cartArticleItem.snapshot
                    ? cartArticleItem.snapshot.comment ===
                          articleSortedItem.comment &&
                      cartArticleItem.snapshot.price_sales ===
                          articleSortedItem.price_sales
                    : true)
            );
        });
        if (index === -1) {
            cartArticleItem.amount = cartArticleItem.snapshot?.amount ?? 1;
            cartArticleItem.comment = cartArticleItem.snapshot?.comment ?? null;
            cartArticleItem.price_sales =
                cartArticleItem.snapshot?.price_sales ??
                cartArticleItem.price_sales;
            // cartArticleItem.price_sales_total = cartArticleItem.price_sales * cartArticleItem.amount;
            // cartArticleItem.price_cost_total = cartArticleItem.price_cost * cartArticleItem.amount;
            cartArticleItem.total = {
                net: {
                    price_sales:
                        cartArticleItem.price_sales * cartArticleItem.amount,
                    price_cost:
                        cartArticleItem.price_cost * cartArticleItem.amount,
                    marge:
                        (cartArticleItem.price_sales -
                            cartArticleItem.price_cost) *
                        cartArticleItem.amount
                },
                gross: {
                    price_sales: parseFloat(
                        (
                            cartArticleItem.price_sales *
                            (1 + cartArticleItem.tax_rate.rate / 100)
                        ).toFixed(2)
                    )
                }
            };
            articleSorted.push(cartArticleItem);
        } else {
            if (!articleSorted[index]) {
                throw `cart article item at index ${index} not found`;
            }
            articleSorted[index].amount =
                articleSorted[index].amount +
                (cartArticleItem.snapshot?.amount ?? 1);
            // articleSorted[index].price_sales_total = articleSorted[index].price_sales * articleSorted[index].amount;
            // articleSorted[index].price_cost_total = articleSorted[index].price_cost * articleSorted[index].amount;
            articleSorted[index].total.net.price_sales =
                articleSorted[index].price_sales * articleSorted[index].amount;
            articleSorted[index].total.net.price_cost =
                articleSorted[index].price_cost * articleSorted[index].amount;
            articleSorted[index].total.net.marge =
                (articleSorted[index].price_sales -
                    articleSorted[index].price_cost) *
                articleSorted[index].amount;
            articleSorted[index].total.gross.price_sales = parseFloat(
                (
                    articleSorted[index].total.net.price_sales *
                    (1 + articleSorted[index].tax_rate.rate / 100)
                ).toFixed(2)
            );
        }
    }
    return articleSorted as CartArticle[];
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;

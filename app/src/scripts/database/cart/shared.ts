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
import { roundToCent } from "@src/scripts/shared/price.js";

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
    const priceSales = roundToCent(priceNetSalesTotal);
    const priceCost = roundToCent(priceNetCostTotal);
    return {
        amount: cartArticle ? getItemAmount(cartArticle) : 0,
        net: {
            price_sales: priceSales,
            price_cost: priceCost,
            // an amount like the marge of a line, not a ratio
            marge: roundToCent(priceSales - priceCost)
        },
        gross: {
            price_sales: roundToCent(priceGrossSalesTotal)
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
            cartArticleItem.total = getLineTotal(cartArticleItem as CartArticle);
            articleSorted.push(cartArticleItem);
        } else {
            if (!articleSorted[index]) {
                throw `cart article item at index ${index} not found`;
            }
            articleSorted[index].amount =
                articleSorted[index].amount +
                (cartArticleItem.snapshot?.amount ?? 1);
            articleSorted[index].total = getLineTotal(articleSorted[index] as CartArticle);
        }
    }
    return articleSorted as CartArticle[];
}

/** the totals of a line for all its units - the gross from the net of the line, rounded to cents */
function getLineTotal(
    item: Pick<CartArticle, "price_sales" | "price_cost" | "amount" | "tax_rate">
): CartArticle["total"] {
    const priceSales = item.price_sales * item.amount;
    return {
        net: {
            price_sales: priceSales,
            price_cost: item.price_cost * item.amount,
            marge: (item.price_sales - item.price_cost) * item.amount
        },
        gross: {
            price_sales: roundToCent(priceSales * (1 + item.tax_rate.rate / 100))
        }
    };
}

/** member access rules (of an admin or an extension) may open it to members */
export const memberAccessAllowed = true;

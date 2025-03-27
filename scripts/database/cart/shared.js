import * as apiData from "../api/data.js";
import * as businessData from "../business/data.js";
import * as cartData from "./data.js";
import { extend as sharedExtend } from "../shared/data.js";
import * as country from "../country/index.js";
import * as currency from "../currency/index.js";
import * as guestData from "../guest/data.js";
import * as memberData from "../member/data.js";
import * as advisorData from "../advisor/data.js";
import * as setting from "../setting/index.js";
import { get } from "../../core/cache/core.js";
const database = {
    api: {
        data: apiData
    },
    advisor: {
        data: advisorData
    },
    business: {
        data: businessData
    },
    cart: {
        data: cartData
    },
    country,
    currency,
    guest: {
        data: guestData
    },
    member: {
        data: memberData
    },
    setting
};

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "article",
        code: "article"
    }
];

/**
 *
 * @param {import("@hubsome/types").Cart} cartItem
 * @returns {Promise<import("@hubsome/types").Cart>}
 */
async function extend(cartItem) {
    try {
        await sharedExtend(cartItem, "cart", extendableResources);
        cartItem.article = sortByAmount(cartItem.article);
        cartItem.total = calculateTotal(cartItem.article);
        cartItem.issuer = await database[cartItem.resource].data.get(
            cartItem.resource_uuid
        );
        cartItem.currency = null;
        const setting = get("setting");
        const coreBusinessUuid = setting.core.brand.business.uuid;
        if (coreBusinessUuid) {
            const businessData =
                await database.business.data.get(coreBusinessUuid);
            if (businessData.country_uuid) {
                const countryData = await database.country.data.get(
                    businessData.country_uuid
                );
                const currencyData = await database.currency.data.get(
                    countryData.currency_uuid
                );
                cartItem.currency = currencyData;
            }
        }
        cartItem._resource = "cart";
        return cartItem;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").CartArticle[]} cartArticle
 * @returns
 */
function calculateTotal(cartArticle) {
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

/**
 *
 * @param {import("@hubsome/types").CartArticle[]} cartArticle
 * @returns {number}
 */
function getItemAmount(cartArticle) {
    let itemAmount = 0;
    for (const cartArticleItem of cartArticle) {
        itemAmount += cartArticleItem.amount;
    }
    return itemAmount;
}

/**
 *
 * @param {import("@hubsome/types").Article} cartArticle
 * @returns {import("@hubsome/types").CartArticle[]}
 */
function sortByAmount(cartArticle) {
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
    return articleSorted;
}

export { calculateTotal, getItemAmount, sortByAmount, extend };

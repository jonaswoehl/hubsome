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
import { getResourceByKey } from "../../core/cache/core.js";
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
}

const extendableResources = [
    {
        resource: "article",
        code: "article"
    }
]

/**
 * 
 * @param {Object} cartItem the cart item object that should be extended with the additional information
 * @returns the extended cart object
 */
async function extendResource(cartItem) {
    try {
        await sharedExtend(cartItem, "cart", extendableResources);
        cartItem.article = sortByAmount(cartItem.article);
        cartItem.total = calculateTotal(cartItem.article)
        cartItem.issuer = await database[cartItem.resource].data.get(cartItem.resource_uuid);
        cartItem.currency = null;
        const coreBusinessUuid = await database.setting.core.brand.getBusiness();
        if (coreBusinessUuid) {
            const businessData = await database.business.data.get(coreBusinessUuid);
            if (businessData.country_uuid) {
                const countryData = await database.country.data.get(businessData.country_uuid);
                const currencyData = await database.currency.data.get(countryData.currency_uuid);
                cartItem.currency = currencyData                    
            }
        }
        cartItem._resource = "cart";
        return cartItem
    } catch(error) {
        throw error
    }
}

function calculateTotal(cartArticle) {
    let priceSalesTotal = 0;
    let priceCostTotal = 0;
    if (cartArticle) {
        for (const cartArticleItem of cartArticle) {
            priceSalesTotal += cartArticleItem.price_sales_total;
            priceCostTotal += cartArticleItem.price_cost_total;
        }
    }
    return {
        price_sales: priceSalesTotal,
        price_cost: priceCostTotal,
        marge: priceSalesTotal && priceCostTotal ? (priceSalesTotal / priceCostTotal) - 1 : 0,
        amount: cartArticle ? getItemAmount(cartArticle) : 0
    }
}

function getItemAmount(cartArticle) {
    let itemAmount = 0;
    for (const cartArticleItem of cartArticle) {
        itemAmount += cartArticleItem.amount;
    }
    return itemAmount;
}

function sortByAmount(cartArticle) {
    if (!cartArticle || !Array.isArray(cartArticle) || cartArticle.length === 0) {
        return null
    }
    const articleSorted = [];
    for (const cartArticleItem of cartArticle) {
        const index = articleSorted.findIndex(function(articleSortedItem) {
            return cartArticleItem.uuid === articleSortedItem.uuid && (cartArticleItem.snapshot ? (cartArticleItem.snapshot.comment === articleSortedItem.comment && cartArticleItem.snapshot.price_sales === articleSortedItem.price_sales) : true)
        });
        if (index === -1) {
            cartArticleItem.amount = cartArticleItem.snapshot?.amount ?? 1;
            cartArticleItem.comment = cartArticleItem.snapshot?.comment ?? null;
            cartArticleItem.price_sales = cartArticleItem.snapshot?.price_sales ?? cartArticleItem.price_sales;
            cartArticleItem.price_sales_total = cartArticleItem.price_sales * cartArticleItem.amount;
            cartArticleItem.price_cost_total = cartArticleItem.price_cost * cartArticleItem.amount;
            articleSorted.push(cartArticleItem)
        } else {
            articleSorted[index].amount = articleSorted[index].amount + (cartArticleItem.snapshot?.amount ?? articleSorted[index].amount);
            articleSorted[index].price_sales_total = articleSorted[index].price_sales * articleSorted[index].amount;
            articleSorted[index].price_cost_total = articleSorted[index].price_cost * articleSorted[index].amount;
        }        
    }
    return articleSorted
}

export {
    calculateTotal, 
    getItemAmount,
    sortByAmount, 
    extendResource
}
import * as apiData from "../api/data.js";
import * as businessData from "../business/data.js";
import * as cartData from "./data.js";
import * as cart_has_resource from "../cart_has_resource/index.js";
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
    cart_has_resource,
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

function calculateTotal(cartArticle) {
    let priceSalesTotal = 0;
    let priceCostTotal = 0;
    if (cartArticle) {
        for (const cartArticleItem of cartArticle) {
            priceSalesTotal += cartArticleItem.price_total;
            priceCostTotal += cartArticleItem.price_cost;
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

/**
 * 
 * @param {Object} cartItem the cart item object that should be extended with the additional information
 * @returns the extended cart object
 */
async function extendResource(cartItem) {
    try {
        const cartArticleUuid = await database.cart_has_resource.data.get(cartItem.uuid, "article");
        // is the total amount of elements in the cart and thus may include duplicates
        const cartArticle = cartArticleUuid?.map(function(uuid) {
            return getResourceByKey("article", "uuid", uuid)
        }) ?? null;
        cartItem.article = database.cart_has_resource.shared.sortByAmount(cartArticle);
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

export {
    calculateTotal, 
    getItemAmount, 
    extendResource
}
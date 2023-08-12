import * as business from "../business/index.js";
import * as cartData from "./data.js";
import * as cartHasResource from "../cart_has_resource/index.js";
import * as country from "../country/index.js";
import * as currency from "../currency/index.js";
import * as member from "../member/index.js";
import * as advisor from "../advisor/index.js";
import * as setting from "../setting/index.js";
const database = {
    advisor: advisor,
    business: business,
    cart: {
        data: cartData
    },
    cartHasResource: cartHasResource,
    country: country,
    currency: currency,
    member: member,
    setting: setting
}

function calculateTotal(cartArticle) {
    let priceTotal = 0;
    for (const cartArticleItem of cartArticle) {
        priceTotal += cartArticleItem.price_total
    }
    return priceTotal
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
function extendResource(cartItem) {
    return new Promise(async function(resolve, reject) {
        try {
            const cartArticle = await database.cartHasResource.article.getArticle(cartItem.uuid);
            cartItem.article = database.cartHasResource.shared.sortByAmount(cartArticle);
            cartItem.price_total = calculateTotal(cartItem.article);
            cartItem.item_amount = cartArticle !== null ? cartArticle.length : 0;
            cartItem.owner = await database[cartItem.resource].data.get(cartItem.resource_uuid);
            cartItem.currency = null;
            const coreBusinessUuid = await database.setting.core.brand.getBusiness();
            if (coreBusinessUuid !== null) {
                const businessData = await database.business.data.get(coreBusinessUuid);
                if (businessData.country_uuid !== null) {
                    const countryData = await database.country.data.get(businessData.country_uuid);
                    const currencyData = await database.currency.data.get(countryData.currency_uuid);
                    cartItem.currency = currencyData                    
                }
            }
            cartItem._resource = "cart";
            resolve(cartItem);
        } catch(error) {
            reject(error)
        }
    })
}

export {calculateTotal, getItemAmount, extendResource};
import * as cartData from "./data.js";
import * as cartHasResource from "../cart_has_resource/index.js";
import * as member from "../member/index.js";
import * as advisor from "../advisor/index.js";
const database = {
    advisor: advisor,
    cart: {
        data: cartData
    },
    cartHasResource: cartHasResource,
    member: member
}

function calculateTotal(cartArticle) {
    let priceTotal = 0;
    cartArticle.forEach(function(cartArticleItem) {
        priceTotal += cartArticleItem.price_total
    });
    return priceTotal
}

function getItemAmount(cartArticle) {
    let itemAmount = 0;
    cartArticle.forEach(function(cartArticleItem) {
        itemAmount += cartArticleItem.amount;
    });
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
            resolve(cartItem);
        } catch(error) {
            reject(error)
        }
    })
}

export {calculateTotal, getItemAmount, extendResource};
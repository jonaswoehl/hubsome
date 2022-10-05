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
 * @param {*} cartUuid the uuid of the requested cart
 * @param {*} cartObject the object that should be extended with the additional information
 * @returns the extended cart object
 */
function extend(cartUuid, cartObject) {
    return new Promise(async function(resolve, reject) {
        try {
            const cartArticle = await database.cartHasResource.article.getArticle(cartUuid);
            cartObject.article = database.cartHasResource.shared.sortByAmount(cartArticle);
            cartObject.price_total = calculateTotal(cartObject.article);
            cartObject.item_amount = cartArticle !== null ? cartArticle.length : 0;
            cartObject.owner = await database[cartObject.resource].data.get(cartObject.resource_uuid);
            resolve(cartObject);
        } catch(error) {
            reject(error)
        }
    })
}

export {calculateTotal, getItemAmount, extend};
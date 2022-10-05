import * as shared from "../../shared/index.js";

function sortByAmount(cartArticle) {
    const articleSorted = [];
    cartArticle.forEach(function(cartArticleItem, cartArticleIndex) {
        const index = articleSorted.findIndex(function(articleSortedItem) {
            return cartArticleItem.uuid == articleSortedItem.uuid
        });
        if (index == -1) {
            cartArticleItem.amount = 1;
            cartArticleItem.price_total = cartArticleItem.price_sales * cartArticleItem.amount;
            articleSorted.push(cartArticleItem)
        } else {
            articleSorted[index].amount++;
            articleSorted[index].price_total = articleSorted[index].price_sales * articleSorted[index].amount;
        }
    })
    return articleSorted
}

export {sortByAmount}
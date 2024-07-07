function sortByAmount(cartArticle) {
    if (!cartArticle) {
        return null
    }
    const articleSorted = [];
    for (const cartArticleItem of cartArticle) {
        const index = articleSorted.findIndex(function(articleSortedItem) {
            return cartArticleItem.uuid == articleSortedItem.uuid
        });
        if (index == -1) {
            cartArticleItem.amount = 1;
            cartArticleItem.price_sales_total = cartArticleItem.price_sales * cartArticleItem.amount;
            cartArticleItem.price_cost_total = cartArticleItem.price_cost * cartArticleItem.amount;
            articleSorted.push(cartArticleItem)
        } else {
            articleSorted[index].amount++;
            articleSorted[index].price_sales_total = articleSorted[index].price_sales * articleSorted[index].amount;
            articleSorted[index].price_cost_total = articleSorted[index].price_cost * articleSorted[index].amount;
        }        
    }
    return articleSorted
}

export {
    sortByAmount
}
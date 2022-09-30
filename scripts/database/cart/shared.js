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

export {calculateTotal, getItemAmount};
/**
 * 
 * @param {import("@hubsome/types").Currency} currencyItem 
 * @returns {import("@hubsome/types").Currency}
 */
function extend(currencyItem) {
    currencyItem._resource = "currency";
    return currencyItem
}

export {
    extend
}
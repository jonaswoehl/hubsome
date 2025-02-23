/**
 * 
 * @param {import("@hubsome/types").Token} tokenItem 
 * @returns {import("@hubsome/types").Token}
 */
function extend(tokenItem) {
    tokenItem._resource = "token";
    return tokenItem
}

export {
    extend
}
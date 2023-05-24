/**
 * 
 * @param { object } hash 
 * @returns 
 */
function getDataFromHash(hash, selector) {
    // check if any hashes where provided via the view
    if (Object.keys(hash).length === 0) {
        return null
    }
    const result = {};
    for (const key in hash) {
        const regexIdentifier = new RegExp(`^${selector}-`, "gm");
        if (regexIdentifier.test(key)) {
            result[key.replace(regexIdentifier, "")] = hash[key]
        }
    }
    // return null if no hashes with "data-" prefix where found
    if (Object.keys(result).length > 0) {
        return result
    }
    return null
}

function getAsyncTag(hash) {
    return hash.loading && hash.loading === true ? "div" : "template";
}

export { getDataFromHash, getAsyncTag }
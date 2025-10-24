export function getDataFromHash(
    hash: Record<string, any>,
    selector: string
): Record<string, any> | null {
    // check if any hashes where provided via the view
    if (Object.keys(hash).length === 0) {
        return null;
    }
    const result: Record<string, any> = {};
    for (const key in hash) {
        const regexIdentifier = new RegExp(`^${selector}-`, "gm");
        if (regexIdentifier.test(key)) {
            result[key.replace(regexIdentifier, "")] = hash[key];
        }
    }
    // return null if no hashes with "data-" prefix where found
    if (Object.keys(result).length > 0) {
        return result;
    }
    return null;
}

/**
 * gets the html element tag name to use for the container
 */
export function getAsyncTag(hash: Record<string, any>): string {
    return hash.loading && hash.loading === true ? "div" : "template";
}

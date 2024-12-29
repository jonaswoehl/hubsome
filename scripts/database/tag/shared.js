/**
 * 
 * @param {import("@hubsome/types").Tag} tagItem 
 * @returns {import("@hubsome/types").Tag}
 */
function extend(tagItem) {
    tagItem._resource = "tag";
    return tagItem
}

export {
    extend
}
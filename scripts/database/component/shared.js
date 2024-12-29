/** @type {import("@hubsome/types").ComponentType[]} */
const typeValid = [
    "content",
    "profile",
    "sales"
]

/**
 * 
 * @param {import("@hubsome/types").Component} componentItem 
 * @returns {import("@hubsome/types").Component}
 */
function extend (componentItem) {
    componentItem._resource = "component";
    return componentItem
}

export {
    extend,
    typeValid
}
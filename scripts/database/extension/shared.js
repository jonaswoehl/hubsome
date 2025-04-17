/**
 *
 * @param {import("@hubsome/types").Extension} extensionItem
 * @returns {import("@hubsome/types").Extension}
 */
function extend(extensionItem) {
    extensionItem._resource = "extension";
    return extensionItem;
}

export { extend };

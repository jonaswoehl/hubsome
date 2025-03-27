/**
 *
 * @param {import("@hubsome/types").Extension} extensionItem
 * @returns {import("@hubsome/types").Extension}
 */
function extend(extensionItem) {
    extensionItem.config = JSON.parse(extensionItem.config);
    extensionItem.data = JSON.parse(extensionItem.data);
    return extensionItem;
}

export { extend };

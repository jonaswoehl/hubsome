const templateValid = [
    "member",
    "page",
    "shared"
];

function resourceNameIsValid(nameRequested) {

}

/**
 * 
 * @param {import("@hubsome/types").Resource} resourceItem 
 * @returns {import("@hubsome/types").Resource}
 */
function extend(resourceItem) {
    resourceItem._resource = "resource";
    return resourceItem
}

export {
    templateValid,
    resourceNameIsValid,
    extend
}
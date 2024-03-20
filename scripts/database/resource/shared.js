const templateValid = [
    "member",
    "page",
    "shared"
];

function resourceNameIsValid(nameRequested) {

}

function extend(resourceItem) {
    resourceItem._resource = "resource";
    return resourceItem
}

export {
    templateValid,
    resourceNameIsValid,
    extend
}
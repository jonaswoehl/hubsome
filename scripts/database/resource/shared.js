const templateValid = [
    "member"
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
const typeValid = [
    "content",
    "profile",
    "sales"
]

function extend (componentItem) {
    componentItem._resource = "component";
    return componentItem
}

export {
    extend,
    typeValid
}
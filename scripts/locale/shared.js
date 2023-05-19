import * as core from "../core/index.js";

function getLocalizeFields(fieldAll, resource) {
    if (!fieldAll) {
        fieldAll = core.cache.core.get("field");
    }
    if (!fieldAll) {
        return null
    }
    const fieldLocalize = [];
    for (const field of fieldAll) {
        if (field.localize == true && field.resource === resource) {
            fieldLocalize.push(field.code)
        }
    }
    return fieldLocalize
}

export { getLocalizeFields }
const fieldDefault = ["id", "uuid", "code", "config", "data", "created_at", "created_by", "updated_at", "updated_by"]

/**
 * 
 * @param {string} name 
 */
function validate(name) {
    if (!name) {
        throw "no identifier provided"
    }
    if (fieldDefault.includes(name)) {
        throw "identifier is reserved"
    }
}

export {
    validate
}
function create() {

}

/**
 * 
 * @param {string} identifier 
 */
function validate(identifier) {
    if (!identifier) {
        throw "no identifier provided"
    }
    if (typeof identifier !== "string") {
        throw "identifier must be of type string"
    }
    const invalidCharacters = ["-", "@", " "];
    for (const item of invalidCharacters) {
        if (identifier.includes(item)) {
            throw `invalid character ${item} found in identifier`
        }
    }
}

export {
    create,
    validate
}
import { validate } from "../../../shared/slug.js";

/**
 * @type {import("@hubsome/types").InputValidationResult}
 */
class ValidationResult {
    /**
     * 
     * @param {string} identifier
     */
    constructor(identifier) {
        this.valid = false;
        this.request = identifier;
        this.error = null;
    }
}

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, setTempValue } = utility;
    const { value: slug } = target;
    const validationResult = new ValidationResult(slug);
    let isValid;
    try {
        validate(slug, options.whitelist ? [options.whitelist] : undefined)
        validationResult.valid = true;
    } catch(error) {
        validationResult.valid = false;
        validationResult.error = error;
    }
    setTempValue("slug_validation",  validationResult);
    await client.refresh(options.refresh_selector);
}

export {
    ValidationResult
}

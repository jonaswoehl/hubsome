import { validate } from "../../../shared/identifier.js";
import { ValidationResult } from "../slug/validate.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, setTempValue } = utility;
    const { value: identifier } = target;
    const validationResult = new ValidationResult(identifier);
    try {
        validate(identifier)
        validationResult.valid = true
    } catch(error) {
        validationResult.valid = false
        validationResult.error = error;
    }
    setTempValue("identifier_validation", validationResult);
    await client.refresh(options.refresh_selector);
}

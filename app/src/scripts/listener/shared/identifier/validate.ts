import type { Context, ListenerTarget } from "@src/types/index.js";
import { validate } from "../../../shared/identifier.js";
import { ValidationResult } from "../slug/validate.js";

type ListenerOptions = {
    refresh_selector: string;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, setTempValue } = utility;
    const { value: identifier } = target;
    if (typeof identifier !== "string") {
        throw `identifier must be of type string but is ${typeof identifier}`
    }
    const validationResult = new ValidationResult(identifier);
    try {
        validate(identifier)
        validationResult.valid = true
    } catch(error) {
        validationResult.valid = false
        validationResult.error = error as string;
    }
    setTempValue("identifier_validation", validationResult);
    await client.refresh(options.refresh_selector);
}

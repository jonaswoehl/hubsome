import type { Context, ListenerTarget } from "@src/types/index.js";
import { validate } from "../../../shared/slug.js";

class ValidationResult {
    valid: boolean;
    request: string;
    error: string | null;
    constructor(identifier: string) {
        this.valid = false;
        this.request = identifier;
        this.error = null;
    }
}

type ListenerOptions = {
    whitelist?: string;
    refresh_selector: string;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, setTempValue } = utility;
    const { value: slug } = target;
    if (typeof slug !== "string") {
        throw `slug must be of type string but is ${typeof slug}`
    }
    const validationResult = new ValidationResult(slug);
    try {
        validate(slug, options.whitelist ? [options.whitelist] : undefined)
        validationResult.valid = true;
    } catch(error) {
        validationResult.valid = false;
        validationResult.error = error as string;
    }
    setTempValue("slug_validation",  validationResult);
    await client.refresh(options.refresh_selector);
}

export {
    ValidationResult
}

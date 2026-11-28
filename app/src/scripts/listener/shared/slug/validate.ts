import type { Context, ListenerTarget } from "@src/types/index.js";
import { validate } from "../../../shared/slug.js";

class ValidationResult {
    valid: boolean;
    request: string | null;
    error: string | null;
    constructor(identifier: string | null) {
        this.valid = false;
        this.request = identifier;
        this.error = null;
    }
}

type ListenerOptions = {
    whitelist?: string | string[];
    refresh_selector: string;
    init?: boolean;
    /** an empty slug is valid - e.g. an item of a custom resource, which has no page of its own without one */
    optional?: boolean;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, setTempValue } = utility;
    const { value: slug } = target;

    const validationResult = new ValidationResult(slug?.toString() ?? null);

    if (options.init || (options.optional && slug === "")) {
        validationResult.valid = true;
    } else {
        if (typeof slug !== "string") {
            throw `slug must be of type string but is ${typeof slug}`
        }
        try {
            validate(slug, options.whitelist ? (Array.isArray(options.whitelist) ? options.whitelist : [options.whitelist]) : undefined)
            validationResult.valid = true;
        } catch(error) {
            console.log(error)
            validationResult.valid = false;
            validationResult.error = error as string;
        }
    }
    setTempValue("slug_validation",  validationResult);
    await client.refresh(options.refresh_selector);
}

export {
    ValidationResult
}

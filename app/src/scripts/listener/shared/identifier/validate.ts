import type { Context, ListenerTarget } from "@src/types/index.js";
import { check } from "../../../shared/identifier.js";
import { ValidationResult } from "../slug/validate.js";

type ListenerOptions = {
    refresh_selector: string;
    /** the resource the id belongs to - picks the rule, see shared/identifier */
    resource: string;
    /** ids that are valid anyway - e.g. the current id of the item, which is taken by itself */
    whitelist?: string | string[] | null;
    /** an empty id is valid */
    optional?: boolean;
    /** the call of the partial as it is rendered - resets what an earlier input left behind */
    init?: boolean;
};

/**
 * checks an id (the `code` of an item) while it is typed - see the partial `input/id`. the rules are the ones the
 * hooks enforce, see shared/identifier
 */
export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, setTempValue, locale } = utility;
    const { value: identifier } = target;

    const validationResult = new ValidationResult(typeof identifier === "string" ? identifier : null);

    if (options.init || (options.optional && identifier === "")) {
        validationResult.valid = true;
    } else {
        const whitelist = options.whitelist === undefined || options.whitelist === null
            ? []
            : (Array.isArray(options.whitelist) ? options.whitelist : [options.whitelist]).map(String);
        const problem = check(options.resource, identifier, { allow: whitelist });
        validationResult.valid = problem === null;
        validationResult.error = problem ? locale.translate(problem.message, problem.value ?? null) : null;
    }
    setTempValue("identifier_validation", validationResult);
    await client.refresh(options.refresh_selector);
}

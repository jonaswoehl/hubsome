import type { Resource, ResourceRaw } from "@types";
import { assert as assertIdentifier } from "@src/scripts/shared/identifier.js";

export const templateValid: Resource["template"][] = [
    "member",
    "page",
    "shared"
];

/**
 * throws unless a resource may be created with the code and template - the code names its table, its media
 * directory and its pages, see the rule of shared/identifier; the template names the module its table is set up
 * from. whether the code is taken is left to the caller, as a resource is initialized again on every start
 */
export function assertResourceDefinition(code: unknown, template: unknown): void {
    assertIdentifier("resource", code, { unique: false });
    if (!templateValid.includes(template as Resource["template"])) {
        throw `invalid resource template ${String(template)}; valid templates are ${templateValid.join(", ")}`;
    }
}

export function extend(resourceItem: ResourceRaw): Resource {
    resourceItem._resource = "resource";
    return resourceItem as Resource;
}

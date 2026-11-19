import type { Resource, ResourceRaw } from "@types";

export const templateValid: Resource["template"][] = [
    "member",
    "page",
    "shared"
];

/**
 * throws unless a resource may be created with the code and template - the code names its table, its media
 * directory and its pages, so it is a plain name; the template names the module its table is set up from
 */
export function assertResourceDefinition(code: unknown, template: unknown): void {
    if (typeof code !== "string" || !/^[a-z][a-z0-9_-]{0,49}$/.test(code)) {
        throw `invalid resource code ${String(code)} - lowercase letters, digits, _ and -, starting with a letter`;
    }
    if (!templateValid.includes(template as Resource["template"])) {
        throw `invalid resource template ${String(template)}; valid templates are ${templateValid.join(", ")}`;
    }
}

export function extend(resourceItem: ResourceRaw): Resource {
    resourceItem._resource = "resource";
    return resourceItem as Resource;
}

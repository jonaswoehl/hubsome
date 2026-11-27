import type { HelperScope } from "@types";
import type { HelperOptions, IssuerResource } from "@types";

import core from "@src/scripts/core/index.js";
import { normalizeExtensionCode, resources } from "@src/scripts/shared/issuer.js";

/** what the fixed identifiers of hubsome are shown as */
const systemLabel: Record<string, string> = {
    core: "System",
    setup: "Setup",
    signup: "Registrierung",
    import: "Import",
    backup_restore: "Wiederherstellung eines Backups"
};

/** what a deleted issuer is shown as */
const resourceLabel: Record<string, string> = {
    user: "Benutzer",
    member: "Mitglied",
    extension: "Extension",
    api: "API-Zugang",
    system: "System"
};

export const scope: HelperScope = "shared";

/**
 * the name of whoever created or changed a record - the identifier of `created_by` / `updated_by`
 * together with the issuer resource next to it (see database/setup/issuer.ts). without the resource
 * (records written before it was kept), the identifier is looked up among all of them
 *
 * usage: {{issuer created_by created_by_resource}}
 */
export default function (
    identifier: string | null | undefined,
    resource: IssuerResource | null | undefined,
    options?: HelperOptions
): string {
    if (typeof identifier !== "string" || !identifier) {
        return "";
    }
    // called with the identifier alone, the options take the place of the resource
    const memberResource = getMemberResource();
    const resourceKnown = typeof resource === "string" && (resources.includes(resource) || memberResource.has(resource))
        ? resource
        : null;
    // without the resource, the custom resources built on the member template are searched after `member`
    const searched = resourceKnown ? [resourceKnown] : resources.flatMap(item => item === "member" ? [item, ...memberResource.keys()] : [item]);
    for (const item of searched) {
        const name = getName(item, identifier, memberResource);
        if (name) {
            return name;
        }
    }
    return resourceKnown
        ? `${resourceLabel[resourceKnown] ?? memberResource.get(resourceKnown) ?? resourceKnown} (nicht mehr vorhanden)`
        : identifier;
}

/**
 * the custom resources built on the member template, whose records sign in to the frontend like
 * members do - by their code, with their name
 */
function getMemberResource(): Map<string, string> {
    try {
        const resource = core.cache.core.get<{ code: string; name?: string; template?: string }>("resource");
        return new Map((Array.isArray(resource) ? resource : [])
            .filter(item => item.template === "member")
            .map(item => [item.code, item.name ?? item.code]));
    } catch (error) {
        return new Map();
    }
}

function getName(resource: IssuerResource, identifier: string, memberResource: Map<string, string>): string | null {
    try {
        if (memberResource.has(resource)) {
            const person = find<{ first_name?: string; last_name?: string }>(resource, item => item.uuid === identifier);
            return person
                ? [person.first_name, person.last_name].filter(Boolean).join(" ")
                : null;
        }
        switch (resource) {
            case "system":
                return systemLabel[identifier] ?? null;
            case "user":
            case "member": {
                const person = find<{ first_name?: string; last_name?: string }>(resource, item => item.uuid === identifier);
                if (!person) {
                    return null;
                }
                return [person.first_name, person.last_name].filter(Boolean).join(" ");
            }
            case "extension": {
                const code = normalizeExtensionCode(identifier);
                const extension = find<{ code: string; name?: string }>("extension", item =>
                    item.uuid === identifier || normalizeExtensionCode(item.code ?? "") === code
                );
                return extension ? `Extension ${extension.name ?? extension.code}` : null;
            }
            case "api": {
                const api = find<{ name?: string }>("api", item => item.uuid === identifier);
                return api ? (api.name ?? "").trim() : null;
            }
            default:
                return null;
        }
    } catch (error) {
        return null;
    }
}

function find<T>(resource: string, predicate: (item: T & { uuid?: string }) => boolean): T | null {
    const items = core.cache.core.get<T & { uuid?: string }>(resource);
    return Array.isArray(items) ? items.find(predicate) ?? null : null;
}

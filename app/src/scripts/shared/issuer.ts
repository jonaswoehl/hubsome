import type { Issuer, IssuerResource } from "@src/types/index.js";

import { getEventContext } from "@src/scripts/hook/event/context.js";

/**
 * the identifiers hubsome writes into `created_by` / `updated_by` when no user, member, extension or
 * api acts - resolved to the issuer resource `system`
 */
export const systemIdentifiers = [
    "core", 
    "setup", 
    "signup", 
    "import", 
    "backup_restore"
] as const;

/**
 * the fixed issuer resources in the order they are looked up by - see `hubsome_issuer_resource`, which
 * looks up the custom resources built on the member template right after `member`
 */
export const resources: IssuerResource[] = [
    "system", 
    "user", 
    "member", 
    "extension", 
    "api"
];

/**
 * reads who created or last changed a record: its identifier together with the kind of resource it
 * belongs to. null if the record names nobody
 */
export function get(
    record: Record<string, any> | null | undefined,
    /** created_by (default) or updated_by */
    kind: "created" | "updated" = "created"
): Issuer | null {
    const uuid = record?.[`${kind}_by`];
    if (typeof uuid !== "string" || !uuid) {
        return null;
    }
    const resource = record?.[`${kind}_by_resource`];
    return {
        // besides the fixed ones, the code of a custom resource built on the member template
        resource: typeof resource === "string" && resource ? resource : null,
        uuid
    };
}

/**
 * an extension acts under its code - written as is (e.g. "projectExtension") or in snake case
 * ("project_extension"), so both are compared by this normalized form
 */
export function normalizeExtensionCode(code: string): string {
    return code.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * who creates or changes a record: the identifier handed along, otherwise the one the event context
 * names (set for every listener and api request). throws if there is
 * neither - e.g. a write at boot, in a scheduled task or a script, which has to name its issuer itself
 */
export function resolve(
    identifier: string | null | undefined,
    /** the column it is written to, named in the error */
    column: "created_by" | "updated_by"
): string {
    if (typeof identifier === "string" && identifier) {
        return identifier;
    }
    const contextIdentifier = getEventContext()?.created_by;
    if (typeof contextIdentifier === "string" && contextIdentifier) {
        return contextIdentifier;
    }
    throw `missing ${column}: hand it over, or write within an event context (a listener or an api request)`;
}

/**
 * who creates a record: the `created_by` of its data
 */
export function getCreatedBy(data: object): string {
    return resolve((data as { created_by?: string | null }).created_by, "created_by");
}

/**
 * who changes a record: the `updated_by` of its data
 */
export function getUpdatedBy(data: object): string {
    return resolve((data as { updated_by?: string | null }).updated_by, "updated_by");
}

/**
 * whether a property names who created or changed a record
 */
export function isIssuerColumn(key: string): boolean {
    return key === "created_by" || key === "updated_by";
}

/**
 * the name of a person: the first and the last name, whichever of them it has - an empty text for none
 */
export function getPersonName(person: { first_name?: string | null; last_name?: string | null } | null | undefined): string {
    return [person?.first_name, person?.last_name].filter(Boolean).join(" ");
}

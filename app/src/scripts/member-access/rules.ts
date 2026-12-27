import type { MemberAccess, Resource } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { getResourceAll, isMemberTemplate } from "@src/scripts/session/member-template.js";
import { getVisibility, getVisibleResourceAll, isMemberAccessAllowed } from "@src/scripts/shared/visibility.js";
import { assertMemberAccessShape } from "./validate.js";
import { getApiNativeResource } from "@src/scripts/api/native.js";

/**
 * which member access rules hold for a resource, in this order:
 *
 * 1. those an admin set in the backend - table `member_access`, for the resources of hubsome and the custom ones alike.
 *    `false` closes the resource
 * 2. those an extension declares on every boot, kept in memory only - with `resource/initialize`
 *    (`member_access_extension`) for a custom resource, with `utility.memberAccess.native` for one of hubsome. an
 *    extension taken away takes its rules along
 * 3. those hubsome ships: `member` and every custom resource on the member template - themselves only, the fields
 *    of the profile only; every resource of hubsome open for reading (`isVisible` in `database/<code>/shared.ts`)
 *    read, as far as it is visible to the member
 * 4. none - closed
 *
 * rules open only what may be opened: custom resources, those on the member template, and the resources of hubsome
 * that say so (`memberAccessAllowed` or `isVisible` of their database module) - never e.g. `user` or `token`
 */
type MemberAccessSource = "admin" | "extension" | "hubsome" | "none";

/** the fields of a member nobody but the member reads, and nobody writes through the member access */
export const memberFieldSecret = ["password", "data"];
/** the fields of a member the member may change themselves */
const memberFieldProfile = ["first_name", "last_name", "gender_uuid"];

/** themselves only, the fields of the profile only - for `member` and the resources on the member template */
const memberAccessMemberDefault: MemberAccess = {
    read: { 
        path: ["uuid"], 
        equals: { 
            me: true 
        } 
    },
    update: { 
        ref: "read" 
    },
    field_default: { 
        read: true, 
        create: false,
        update: false
    },
    field: Object.fromEntries([
        ...memberFieldSecret.map(code => [code, { 
            read: false, 
            create: false,
            update: false
        }]),
        // a member is never created by a member - only changed
        ...memberFieldProfile.map(code => [code, { 
            read: true, 
            update: true
        }])
    ])
};

/** for the resources of hubsome open for reading - which items a member reads, their `isVisible` decides */
const memberAccessVisible: MemberAccess = {
    read: true
};

/** the rules an admin set, per resource - loaded from the table `member_access`, see `loadMemberAccessAdmin` */
const memberAccessAdmin = new Map<string, MemberAccess | false>();

/** the rules the extensions declared on this boot, per resource */
const memberAccessExtension = new Map<string, { rule: MemberAccess | false; extension_code: string }>();

/** 
 * reads the rules of the admin anew - on boot and whenever they are saved 
 */
export async function loadMemberAccessAdmin(): Promise<void> {
    const rows = await database.member_access.all.get();
    memberAccessAdmin.clear();
    for (const row of rows) {
        memberAccessAdmin.set(row.resource, row.rule);
    }
}

/**
 * 
 */
export function getMemberAccessAdmin(resource: string): MemberAccess | false | null {
    return memberAccessAdmin.get(resource) ?? null;
}

/** 
 * the rules an extension declares for a resource - the custom resources through `resource/initialize` 
 */
export function registerMemberAccessExtension(
    extensionCode: string,
    resource: string,
    rule: MemberAccess | false,
    /** declared with `resource/initialize`, before the resource may exist - it is a custom one either way */
    options?: { custom?: boolean }
): void {
    assertMemberAccessShape(rule, resource);
    if (!options?.custom && !isMemberAccessOpenable(resource)) {
        throw `the member access rules can not open ${resource} - it is no custom resource, and the resource of hubsome does not allow it`;
    }
    const current = memberAccessExtension.get(resource);
    if (current && current.extension_code !== extensionCode) {
        console.warn(`the member access of ${resource} declared by ${current.extension_code} is replaced by that of ${extensionCode}`);
    }
    memberAccessExtension.set(resource, { rule, extension_code: extensionCode });
}

/**
 * 
 */
export function getMemberAccessExtension(resource: string): { rule: MemberAccess | false; extension_code: string } | null {
    return memberAccessExtension.get(resource) ?? null;
}

/** 
 * forgets the rules of the extensions - on boot, before they declare them again 
 */
export function clearMemberAccessExtension(): void {
    memberAccessExtension.clear();
}

/**
 * 
 */
export function isCustomResource(resource: string): boolean {
    return Boolean(core.cache.core.get<Resource>("resource")?.some(item => item.code === resource));
}

/** 
 * whether rules may open a resource to members at all - see the order above 
 */
export function isMemberAccessOpenable(resource: string): boolean {
    return isCustomResource(resource) || isMemberTemplate(resource) || isMemberAccessAllowed(resource);
}

/** 
 * the resources of hubsome rules may open, whether they have any or not - for the backend 
 */
export function getMemberAccessOpenableNative(): string[] {
    return Object.keys(database).filter(code => !isCustomResource(code) && isMemberAccessAllowed(code));
}

/**
 * every resource rules may hold for: the custom resources, the members and the resources on the member template, and
 * the other resources of hubsome that have rules - open for reading (`isVisible`) or declared by an extension
 */
export function getMemberAccessResources(): string[] {
    return [...new Set([
        ...(core.cache.core.get<Resource>("resource") ?? []).map(item => item.code),
        ...getResourceAll(),
        ...getVisibleResourceAll(),
        ...[...memberAccessAdmin.keys(), ...memberAccessExtension.keys()].filter(isMemberAccessOpenable)
    ])];
}

export function isMemberAccessResource(resource: string): boolean {
    return getMemberAccessResources().includes(resource);
}

/**
 * what the hooks can write of a resource for a member - whether the rules allow it is another question: custom
 * resources are created, changed and deleted, members and resources on the member template only changed (they sign
 * up and delete their account elsewhere), the other resources of hubsome as far as the api offers the action for them
 * (`apiNativeResource`, never one of the administration) - with the fields a rule names only, see `isFieldAllowed`
 */
export function isMemberAccessWritable(resource: string, action: "create" | "update" | "delete"): boolean {
    if (isMemberTemplate(resource)) {
        return action === "update";
    }
    if (isCustomResource(resource)) {
        return true;
    }
    const native = getApiNativeResource(resource);
    return Boolean(native && !native.admin && native.action.includes(action) && isMemberAccessOpenable(resource));
}

/** 
 * a resource of hubsome - not a custom one, not one on the member template 
 */
function isNativeResource(resource: string): boolean {
    return !isCustomResource(resource) && !isMemberTemplate(resource);
}

/** 
 * the rules that hold for a resource, and where they come from 
 */
export function getMemberAccess(resource: string): { rule: MemberAccess | null; source: MemberAccessSource } {
    if (!isMemberAccessOpenable(resource)) {
        return { rule: null, source: "none" };
    }
    const admin = memberAccessAdmin.get(resource);
    if (admin !== undefined) {
        return { rule: admin || null, source: "admin" };
    }
    const extension = memberAccessExtension.get(resource);
    if (extension) {
        return { rule: extension.rule || null, source: "extension" };
    }
    if (!isCustomResource(resource) && getVisibility(resource)) {
        return { rule: memberAccessVisible, source: "hubsome" };
    }
    if (isMemberTemplate(resource)) {
        return { rule: memberAccessMemberDefault, source: "hubsome" };
    }
    return { rule: null, source: "none" };
}

/** 
 * whether a member reads a field of a resource, or writes it when an item is created or changed - the secrets of a
 * member never. the rule of the field comes first, then `field_default`
 */
export function isFieldAllowed(resource: string, rule: MemberAccess | null, field: string, kind: "read" | "create" | "update"): boolean {
    if (!rule) {
        return false;
    }
    if (memberFieldSecret.includes(field) && isMemberTemplate(resource)) {
        return false;
    }
    // a resource of hubsome is written in the fields a rule names only - its columns hold what the shop or the site
    // relies on (prices, stock, whether it is published)
    if (kind === "read") {
        // what an editor field is served with (`<x>_html`, `<x>_css`, `<x>_js`) is read as the field, the css and js as
        // the html first - unless a rule names them
        const name = /^(.+)_(?:html|css|js)$/.exec(field)?.[1];
        const own = rule.field?.[field]?.read ?? (name ? rule.field?.[`${name}_html`]?.read ?? rule.field?.[name]?.read : undefined);
        return own ?? rule.field_default?.read ?? true;
    }
    // whether an item is delivered is the decision of the backend - a member writes it only where a rule names it, of
    // every resource (an item a member creates is published)
    if (field === "published") {
        return rule.field?.[field]?.[kind] ?? false;
    }
    const fallback = isNativeResource(resource) ? false : true;
    return rule.field?.[field]?.[kind] ?? rule.field_default?.[kind] ?? fallback;
}

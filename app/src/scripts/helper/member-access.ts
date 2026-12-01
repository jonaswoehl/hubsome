import type { HelperScope } from "@types";
import type { Extension, Field, HelperOptions, MemberAccess, MemberAccessCondition, Policy, Resource } from "@types";

import core from "@src/scripts/core/index.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import { hasPublication } from "@src/scripts/shared/visibility.js";
import {
    getMemberAccess,
    getMemberAccessAdmin,
    getMemberAccessExtension,
    getMemberAccessOpenableNative,
    isMemberAccessOpenable,
    isMemberAccessWritable
} from "@src/scripts/member-access/rules.js";
import { getWritableKeys } from "@src/scripts/member-access/item.js";
import { checkMemberAccess } from "@src/scripts/member-access/validate.js";
import { getMemberAccessValidator } from "@src/scripts/member-access/validator.js";
import { isContextFiltered } from "@src/scripts/member-access/context.js";
import { isExtensionEnforcing } from "@src/scripts/member-access/enforce.js";

export const scope: HelperScope = "backend";

/**
 * the member access of a resource as the backend shows it, see `getMemberAccessView` below - read while rendering,
 * so it holds after a refresh of a listener too. without a code the resources rules may open (`native`, `custom`). the backend
 * only - a theme gets null
 *
 * usage: {{#with (memberAccess code)}}{{> member-access}}{{/with}}, {{#foreach (memberAccess)}}…{{/foreach}}
 */
export default function (...args: unknown[]) {
    const options = args.pop() as HelperOptions & { data?: { engine?: { identifier?: string } } };
    if (options?.data?.engine?.identifier !== "backend") {
        return null;
    }
    const code = typeof args[0] === "string" && args[0] ? args[0] : null;
    if (!code) {
        return getMemberAccessList();
    }
    return isMemberAccessOpenable(code) ? getMemberAccessView(code) : null;
}

/**
 * what the backend shows of the member access of a resource - of hubsome or a custom one: the rules that hold and
 * where they come from (the admin, which extension, hubsome), the problems of their paths, the delete behaviour of
 * the relation fields, and the validators the extensions added
 */
function getMemberAccessView(code: string) {
    const { rule, source } = getMemberAccess(code);
    const admin = getMemberAccessAdmin(code);
    const extension = getMemberAccessExtension(code);
    const pretty = (value: unknown) => value === null || value === undefined ? null : JSON.stringify(value, null, 2);
    return {
        code,
        source,
        // the rules of hubsome: the member themselves, or what the resource shows (`isVisible`)
        shipped: source === "hubsome" ? (isMemberTemplate(code) ? "member" : "visible") : null,
        extension_code: source === "extension" ? extension?.extension_code ?? null : null,
        // a resource closed on purpose is not the same as one nobody gave rules
        closed_on_purpose: admin === false || (admin === null && extension?.rule === false),
        rule: pretty(rule),
        // the rules that hold as the one json card of a read only editor (partial input/editor)
        rule_content: [{ type: "json", data: pretty(rule) ?? "" }],
        extension: pretty(extension?.rule),
        admin: pretty(admin),
        // the own rules as the one json card of the editor (partial input/editor, fixed)
        admin_content: [{ type: "json", data: pretty(admin) ?? "" }],
        problem: checkMemberAccess(code, rule),
        relation: (core.cache.core.get<Field>("field") ?? [])
            .filter(field => field.resource === code && (field.type === "select" || field.type === "multi_select"))
            .map(field => ({ code: field.code, name: field.name, source_resource: field.source_resource, on_delete: field.on_delete ?? null })),
        // whether `@root.<code>` of a signed-in member (or a guest) only holds what they may read - every resource with rules
        context_filtered: isContextFiltered(code),
        // the extensions whose listeners write and read under the rules
        enforced_by: (core.cache.core.get<Extension>("extension") ?? []).filter(item => isExtensionEnforcing(item.code)).map(item => item.code).join(", "),
        validator: getMemberAccessValidator(code).map(item => ({ extension_code: item.extension_code, description: item.validator.description })),
        // the rule of each as text (to apply) and as the one json card of a read only editor (partial input/editor)
        preset: getMemberAccessPreset(code).map(item => {
            const rule = JSON.stringify(item.rule, null, 2);
            return { ...item, rule, content: [{ type: "json", data: rule }] };
        })
    };
}

/** an example of rules - `description` may name `{name}` */
type MemberAccessPreset = {
    key: string;
    title: string;
    description: string;
    name?: string;
    rule: MemberAccess | false;
};

/**
 * examples of rules for a resource, to take over as own rules - made of what the resource has (its fields, whether
 * members may write it, the policies of the instance), so each one can be saved as it is
 */
function getMemberAccessPreset(code: string): MemberAccessPreset[] {
    const preset: MemberAccessPreset[] = [];
    const own: MemberAccessCondition = { path: ["created_by"], equals: { me: true } };
    const field = (core.cache.core.get<Field>("field") ?? []).filter(item => item.resource === code);
    preset.push({
        key: "read",
        title: "Read for everyone",
        description: "Members and guests read every item - nobody writes.",
        rule: { read: true }
    });
    if (isMemberTemplate(code)) {
        preset.push({
            key: "self",
            title: "Themselves only",
            description: "A member reads and changes their own profile, and only their name.",
            rule: {
                read: { path: ["uuid"], equals: { me: true } } as MemberAccessCondition,
                update: { ref: "read" },
                field_default: { read: true, create: false, update: false },
                field: { first_name: { update: true }, last_name: { update: true } }
            }
        });
    } else if (isMemberAccessWritable(code, "create")) {
        // a resource of hubsome is written in the fields a rule names only - see `isFieldAllowed`
        const writable = [...getWritableKeys(code)];
        const named = ["name", "title", "description"].filter(key => writable.includes(key));
        const fieldWrite = Object.fromEntries((named.length > 0 ? named : writable.slice(0, 2)).map(key => [key, { create: true, update: true }]));
        const custom = (core.cache.core.get<Resource>("resource") ?? []).some(item => item.code === code);
        preset.push({
            key: "own",
            title: "Own items",
            description: custom
                ? "A member creates items and reads, changes and deletes the ones they created."
                : "A member creates items and reads, changes and deletes the ones they created - in the fields named only.",
            rule: {
                read: own,
                create: true,
                ...(isMemberAccessWritable(code, "update") ? { update: { ref: "read" } } : {}),
                ...(isMemberAccessWritable(code, "delete") ? { delete: { ref: "read" } } : {}),
                ...(custom ? {} : { field: fieldWrite })
            }
        });
        // an item that is not published is kept from everybody but its author anyway
        if (hasPublication(code)) {
            preset.push({
                key: "published-or-own",
                title: "Published ones, and their own",
                description: "Everybody reads the published items, a member also the ones they created and changes them.",
                rule: {
                    read: true,
                    create: true,
                    ...(isMemberAccessWritable(code, "update") ? { update: own } : {}),
                    ...(custom ? {} : { field: fieldWrite })
                }
            });
        }
    }
    const policy = (core.cache.core.get<Policy>("policy") ?? []).find(item => item.active);
    if (policy) {
        preset.push({
            key: "policy",
            title: "Members of a policy",
            description: "Only members who pass the policy {name} read the items.",
            name: `${policy.name} (${policy.code})`,
            rule: { read: { policy: policy.code } }
        });
    }
    const hidden = field.find(item => item.type !== "media" && item.type !== "multi_media");
    if (hidden) {
        preset.push({
            key: "hide-field",
            title: "Read without a field",
            description: "Everybody reads the items, but not the field {name}.",
            name: `${hidden.name} (${hidden.code})`,
            rule: { read: true, field: { [hidden.code]: { read: false, create: false, update: false } } }
        });
    }
    preset.push({
        key: "closed",
        title: "Closed",
        description: "Closed to members on purpose - the rules of an extension or hubsome do not hold either.",
        rule: false
    });
    return preset;
}

/** the resources rules may open, with where their rules come from - the list of the backend page, of hubsome and custom */
function getMemberAccessList() {
    const entry = (code: string) => {
        const { source } = getMemberAccess(code);
        return { code, source, extension_code: source === "extension" ? getMemberAccessExtension(code)?.extension_code ?? null : null };
    };
    return {
        native: getMemberAccessOpenableNative().sort().map(entry),
        custom: (core.cache.core.get<Resource>("resource") ?? []).map(item => item.code).sort().map(entry)
    };
}

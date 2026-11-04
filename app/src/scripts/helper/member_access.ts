import type { Extension, Field, HelperOptions, Resource } from "@types";

import core from "@src/scripts/core/index.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import {
    getMemberAccess,
    getMemberAccessAdmin,
    getMemberAccessExtension,
    getMemberAccessOpenableNative,
    isMemberAccessOpenable
} from "@src/scripts/member-access/rules.js";
import { checkMemberAccess } from "@src/scripts/member-access/validate.js";
import { getMemberAccessValidator } from "@src/scripts/member-access/validator.js";
import { isContextFiltered } from "@src/scripts/member-access/context.js";
import { isExtensionEnforcing } from "@src/scripts/member-access/enforce.js";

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
        // the extension the rules come from, when they do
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
        validator: getMemberAccessValidator(code).map(item => ({ extension_code: item.extension_code, description: item.validator.description }))
    };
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

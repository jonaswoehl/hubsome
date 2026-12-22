import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import { holdsComponent } from "@src/scripts/database/component/shared.js";

export const scope: HelperScope = "backend";

/**
 * checks whether the role of the signed in user grants access to a component.
 * usage:
 * {{#if (can "page")}} - true if the role has the component with the code `page`
 * {{#if (can "setting_role")}} - a component of the kind setting: only true along with the component `setting`
 * {{#if (can "setting_*")}} - true if the role has a component whose code starts with `setting_` (with `setting`)
 * {{#if (can permission)}} - an empty permission always passes, e.g. for items without a component
 * an administrator role passes every check
 */
export default function (
    permission: string | HelperOptions | undefined,
    options?: HelperOptions
): boolean {
    if (arguments.length === 1) {
        options = permission as HelperOptions;
        permission = undefined;
    }
    if (permission === undefined || permission === null || permission === "") {
        return true;
    }
    // e.g. an object handed over by mistake - it names no component
    if (typeof permission !== "string") {
        return false;
    }
    const role = options?.data?.root?.session?.user?.role;
    if (role?.administrator === true) {
        return true;
    }
    const component: { code?: string }[] | undefined = role?.component;
    if (!Array.isArray(component)) {
        return false;
    }
    const code = new Set(component.map(item => item.code).filter((item): item is string => typeof item === "string"));
    if (permission.endsWith("*")) {
        const prefix = permission.slice(0, -1);
        return [...code].some(item => typeof item === "string" && item.startsWith(prefix) && holdsComponent(code, item));
    }
    return holdsComponent(code, permission);
}

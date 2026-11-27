import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

export const scope: HelperScope = "backend";

/**
 * checks whether a backend path is the one of the current request, e.g. to highlight the active navigation item.
 * the path is relative to the backend namespace and its query is ignored. a path also counts as active
 * for its sub pages (`article` for `/backend/article/edit?uuid=…`), an empty path only for the backend root.
 * usage:
 * {{#if (activeNavItem "article")}}active{{/if}}
 * {{#if (activeNavItem "")}} - the dashboard
 */
export default function (
    path: string | HelperOptions | undefined,
    options?: HelperOptions
): boolean {
    if (arguments.length === 1) {
        options = path as HelperOptions;
        path = undefined;
    }
    const root = options?.data?.root;
    const namespace = root?.setting?.core?.link?.backend?.namespace;
    const url: string | null | undefined = root?.connection?.request?.original_url;
    if (!namespace || !url) {
        return false;
    }
    const normalize = (value: string) => (value.split("?")[0] ?? "").replace(/\/+$/, "");
    const current = normalize(url);
    const subpath = typeof path === "string" ? normalize(path).replace(/^\/+/, "") : "";
    const target = `/${namespace}${subpath ? `/${subpath}` : ""}`;
    if (!subpath) {
        return current === target;
    }
    return current === target || current.startsWith(`${target}/`);
}

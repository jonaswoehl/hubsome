import type { HelperOptions, HelperScope } from "@types";

import { getLinkUrl } from "@src/scripts/editor/link.js";

export const scope: HelperScope = "shared";

/**
 * the address of a page, a post or an item with a page of its own in the language of the request, by its uuid - read
 * from the cache, so the address of an item whose resource the visitor may not list is found as well. `#` for one that
 * is gone or not online, so a link never breaks the render
 *
 * usage: <a href="{{itemUrl "<uuid>"}}">
 */
export default function (uuid: unknown, options: HelperOptions): string {
    if (typeof uuid !== "string" || !uuid) {
        return "#";
    }
    try {
        return getLinkUrl(uuid.toLowerCase(), options.data?.root?.connection?.request?.locale) ?? "#";
    } catch (error) {
        return "#";
    }
}

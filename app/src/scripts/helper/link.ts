import type { HelperScope } from "@types";
import type { HelperOptions, Page, Slug } from "@types";

import core from "@src/scripts/core/index.js";

export const scope: HelperScope = "shared";

export default function (
    this: any,
    slug: Slug,
    options: HelperOptions
): string {
    try {
        const pageCached = core.cache.core.get<Page>("page");
        const page = pageCached.find(function (item) {
            return item.slug === slug;
        });
        if (!page) {
            throw "page not found";
        }
        return `<a href="" data-slug="${slug}" data-core-type="link">${options.fn(this)}</a>`;
    } catch (error) {
        return error as string;
    }
}

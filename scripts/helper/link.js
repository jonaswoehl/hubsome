import * as cache from "../core/cache/index.js";

/**
 *
 * @param {import("@hubsome/types").Slug} slug
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string}
 */
export default function (slug, options) {
    try {
        const pageCached = cache.core.get("page");
        const index = pageCached.findIndex(function (item) {
            return item.slug === slug;
        });
        if (index === -1) {
            throw "page not found";
        }
        return `<a href="" data-slug="${slug}" data-core-type="link">${options.fn(this)}</a>`;
    } catch (error) {
        return error;
    }
}

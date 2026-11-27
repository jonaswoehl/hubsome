import type { HelperScope } from "@types";
import type { HelperOptions, PageTemplate, SharedTemplate } from "@types";
import core from "@src/scripts/core/index.js";

import { aliasMap, siteMap } from "@src/routes/frontend/site.js";

export const scope: HelperScope = "backend";

/**
 * builds the absolute url based on the provided data  
 * if no options are provided, it trys to find a slug in the context it is executed in
 */
export default function(this: SharedTemplate | undefined, options: HelperOptions<{
    slug?: string;
    subpath?: string;
}>): string {
    const setting = core.cache.core.get("setting");
    const url = new URL(setting.core.link.root.url);
    const { subpath, slug } = options.hash;
    if (subpath) {
        url.pathname = subpath
        return url.toString()
    }
    const slugToSearch = slug || this?.slug;
    if (!slugToSearch) {
        throw "if no subpath provided, a slug is mandatory"
    }
    let resource: string | undefined;
    resource = siteMap.get(slugToSearch)?._resource;
    if (!resource) {
        resource = aliasMap.get(slugToSearch)
    }
    if (!resource) {
        throw "unable to determine resource"
    }
    const resourceData = core.cache.core.getResourceByKey<PageTemplate>(resource, "slug", slugToSearch);
    if (!resourceData) {
        throw `unable to find ${resource} with slug ${slugToSearch}`
    }
    url.pathname = resourceData.url;
    return url.toString()
}
import express from "express";
const router = express.Router();
import xml from "xml";

import * as core from "../../scripts/core/index.js";
import { format } from "../../scripts/shared/date.js";

import { aliasMap } from "./site.js";

router.get("/", async function (req, res) {
    const sitemap = {
        urlset: [
            {
                _attr: {
                    xmlns: "http://www.sitemaps.org/schemas/sitemap/0.9"
                }
            }
        ]
    };
    const setting = core.cache.core.get("setting");
    for (const resource of ["page", "post"]) {
        const resourceAll = core.cache.core.get(resource);
        if (!resourceAll) {
            continue;
        }
        for (const item of resourceAll) {
            if (excludeFromSitemap(item)) {
                continue;
            }
            sitemap.urlset.push({
                url: [
                    {
                        loc: `${setting.core.link.root.url}${item.url}`
                    },
                    {
                        lastmod: format(item.updated_at, "yyyy-mm-dd")
                    },
                    {
                        changefreq: "monthly"
                    }
                ]
            });
        }
    }
    for (const [slug, resource] of aliasMap.entries()) {
        const resourceData = core.cache.core.getResourceByKey(
            resource,
            "slug",
            slug
        );
        const pageData = core.cache.core.getResourceByKey(
            "page",
            "uuid",
            resourceData.page_uuid
        );
        if (excludeFromSitemap(pageData, resourceData)) {
            continue;
        }
        sitemap.urlset.push({
            url: [
                {
                    loc: `${setting.core.link.root.url}${resourceData.url}`
                },
                {
                    lastmod: format(resourceData.updated_at, "yyyy-mm-dd")
                },
                {
                    changefreq: "monthly"
                }
            ]
        });
    }

    const xmlString = xml(sitemap, {
        declaration: true
    });
    res.set("Content-Type", "text/xml");
    res.send(xmlString);
});

/**
 *
 * @param {import("@hubsome/types").Site} pageItem
 * @param {import("@hubsome/types").SharedTemplate} [resourceData]
 * @returns a boolean stating whether the resource should be excluded from the sitemap
 */
function excludeFromSitemap(pageItem, resourceData) {
    return (
        !pageItem.published ||
        pageItem.restricted ||
        (resourceData ?? pageItem).sitemap_exclude ||
        (resourceData ? !resourceData.active : false)
    );
}

export default router;

export { excludeFromSitemap };

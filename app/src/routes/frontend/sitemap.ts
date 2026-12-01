import type {
    SharedTemplate,
    Site,
    HTTPRequest,
    HTTPResponse,
    Page
} from "@types";

import express from "express";
const router = express.Router();
import xml from "xml";

import core from "@src/scripts/core/index.js";
import { format } from "@src/scripts/shared/date.js";
import { isItemPublished } from "@src/scripts/shared/visibility.js";

import { aliasMap } from "./site.js";

router.get("/", async function (req: HTTPRequest, res: HTTPResponse) {
    const sitemap: Record<string, any> = {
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
        const resourceAll = core.cache.core.get<Site>(resource);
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
                        lastmod: format(
                            item.updated_at ?? item.created_at,
                            "yyyy-mm-dd"
                        )
                    },
                    {
                        changefreq: "monthly"
                    }
                ]
            });
        }
    }
    for (const [slug, resource] of aliasMap.entries()) {
        const resourceData = core.cache.core.getResourceByKey<SharedTemplate>(
            resource,
            "slug",
            slug
        );
        const pageData = core.cache.core.getResourceByKey<Page>(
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
                    lastmod: format(
                        resourceData.updated_at ?? resourceData.created_at,
                        "yyyy-mm-dd"
                    )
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
    res.status(200).send(xmlString);
});

/**
 * indicates whether the resource should be excluded from the sitemap
 */
export function excludeFromSitemap(
    pageItem: Site,
    resourceData?: SharedTemplate | null
): boolean {
    return (
        !pageItem.published ||
        pageItem.restricted ||
        (resourceData ?? pageItem).sitemap_exclude ||
        (resourceData ? !isItemPublished(resourceData) : false)
    );
}

export default router;

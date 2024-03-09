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
    }
    const setting = core.cache.core.get("setting");
    for (const resource of ["page", "post"]) {
        const resourceAll = core.cache.core.get(resource);
        if (!resourceAll) {
            continue
        }
        for (const item of resourceAll) {
            if (!item.published || item.restricted || item.sitemap_exclude) {
                continue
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
            })
        }
    }
    for (const [ slug, resource ] of aliasMap.entries()) {
        const resourceData = core.cache.core.getResourceByKey(resource, "slug", slug);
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
        })
    }
    
    const xmlString = xml(sitemap, {
        declaration: true
    });
    res.set("Content-Type", "text/xml");
    res.send(xmlString)
})

export default router;
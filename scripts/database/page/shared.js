
import * as pageHasResource from "../page_has_resource/index.js";
import * as setting from "../setting/index.js";
import * as route from "../../route/index.js";
import { extend as extendTag } from "../tag/shared.js";
import { minify as minifyJS } from "terser";
import CleanCss from "clean-css";

const database = {
    pageHasResource,
    setting,
    tag: {
        shared: {
            extend: extendTag
        }
    }
}

function extend(pageItem) {
    try {
        if (pageItem.audience) {
            pageItem.audience = JSON.parse(pageItem.audience)
        }
        pageItem._resource = "page";
        return pageItem
    } catch(error) {
        throw error
    }
}

async function extendWithResource(pageItem) {
    try {
        pageItem.division = await database.pageHasResource.division.getDivision(pageItem.uuid);
        pageItem.file = await database.pageHasResource.file.getFile(pageItem.uuid);
        pageItem.membership = await database.pageHasResource.membership.getMembership(pageItem.uuid);
        pageItem.role = await database.pageHasResource.role.getRole(pageItem.uuid);
        pageItem.tag = await database.pageHasResource.tag.getTag(pageItem.uuid);
        if (pageItem.tag) {
            for (const item of pageItem.tag) {
                await database.tag.shared.extend(item)
            }
        }
        pageItem.url = await route.site.getUrl(pageItem);
        try {
            const { code } = await minifyJS(pageItem.js)
            pageItem.js_minified = code ?? null;
        } catch(error) {
            pageItem.js_minified = null;
        }
        try {
            const { styles: minified } = new CleanCss().minify(pageItem.css);
            pageItem.css_minified = minified;
        } catch(error) {
            pageItem.css_minified = null;
        }
        return pageItem
    } catch(error) {
        throw error
    }
}

export {
    extend, 
    extendWithResource
}
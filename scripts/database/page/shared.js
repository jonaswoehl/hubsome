
import * as page_has_resource from "../page_has_resource/index.js";
import * as setting from "../setting/index.js";
import * as route from "../../route/index.js";
import * as policy from "../../database/policy/index.js";
import { extend as extendTag } from "../tag/shared.js";
import { minify as minifyJS } from "terser";
import CleanCss from "clean-css";

const database = {
    page_has_resource,
    policy,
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
        pageItem.policy = await database.page_has_resource.data.get(pageItem.uuid, "policy");
        if (pageItem.policy) {
            const policyArray = [];
            for (const policyUuid of pageItem.policy) {
                const data = await database.policy.data.get(policyUuid);
                await database.policy.shared.extend(data)
                policyArray.push(data)
            }
            pageItem.policy = policyArray;
        }
        pageItem.division = await database.page_has_resource.division.getDivision(pageItem.uuid);
        pageItem.file = await database.page_has_resource.file.getFile(pageItem.uuid);
        pageItem.membership = await database.page_has_resource.membership.getMembership(pageItem.uuid);
        pageItem.role = await database.page_has_resource.role.getRole(pageItem.uuid);
        pageItem.tag = await database.page_has_resource.tag.getTag(pageItem.uuid);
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
import * as article_has_resource from "../article_has_resource/index.js";
import * as databaseFile from "../file/index.js";
import * as databaseSetting from "../setting/index.js";
import * as databaseBusiness from "../business/index.js";
import { get as getPromotionData } from "../promotion/data.js"
import { getByResource } from "../promotion_has_resource/data.js";
import { extend as extendTag } from "../tag/shared.js";
import { get } from "./data.js";
import * as file from "../../file/index.js";
import * as core from "../../core/index.js"
import * as config from "../../../config.js";
import path from "path";
import { markField } from "../field/shared.js";
const database = {
    article: {
        data: {
            get
        }
    },
    article_has_resource,
    business: databaseBusiness,
    promotion: {
        data: {
            get: getPromotionData
        }
    },
    promotion_has_resource: {
        data: {
            getByResource
        }
    },
    tag: {
        shared: {
            extend: extendTag
        }
    },
    file: databaseFile,
    setting: databaseSetting
}

const defaultColumn = ["id", "uuid", "reference_number", "name", "type", "config", "active", "description", "price_cost", "price_sales", "vendor_uuid", "created_at", "created_by", "updated_at", "updated_by", "version"];
async function extend(articleItem, options) {
    try {
        articleItem.config = JSON.parse(articleItem.config);
        const settingCoreArticle = await database.setting.core.article.get();
        const parentData = await database.article_has_resource.article.getArticleParent(articleItem.uuid);
        if (options?.recursive !== false && parentData && settingCoreArticle.relationship.parent.inherit) {
            await extend(parentData)
            if (!options || "parent_overwrite" in options === false || options.parent_overwrite === true) {
                if (settingCoreArticle.relationship.parent.overwrite == true) {
                    checkParentOverwrite(articleItem, parentData);
                    function checkParentOverwrite(item, parent) {
                        if (item === null) {
                            return
                        }
                        for (const key in item) {
                            if (item[key] === null || item[key] === "") {
                                item[key] = parent[key]
                            }
                            if (typeof item[key] === "object") {
                                checkParentOverwrite(item[key], parent[key])
                            }
                        }
                    }
                }
            }
        }
        articleItem.parent = parentData;
        articleItem.children = await database.article_has_resource.article.getArticleChildrenUuid(articleItem.uuid);
        if (articleItem.children) {
            const resultArray = [];
            for (const uuid of articleItem.children) {
                const articleData = await database.article.data.get(uuid);
                await extend(articleData, {
                    recursive: false
                })
                resultArray.push(articleData)
            }
            articleItem.children = resultArray;
        }
        articleItem.file = {
            media: {
                avatar: await database.file.all.getByPathRegex(file.utility.createMediaPathRelative("article", articleItem.uuid, "avatar")),
                custom: await database.file.all.getByPathRegex(file.utility.createMediaPathRelative("article", articleItem.uuid, "custom"))
            },
            file: await database.article_has_resource.file.getFile(articleItem.uuid)
        };
        const cacheCoreSetting = core.cache.core.get("setting", false);
        const urlRoot = cacheCoreSetting.core.link.root.url ?? config.app.url;
        for (const mediaType in articleItem.file.media) {
            if (!articleItem.file.media[mediaType]) {
                continue
            }
            for (const item of articleItem.file.media[mediaType]) {
                item.url = `${urlRoot}/${config.app.media.directory}${item.path}/${item.name}.${item.extension}`;
            }
        }
        articleItem.membership = await database.article_has_resource.membership.getMembership(articleItem.uuid);
        articleItem.tag = await database.article_has_resource.tag.getTag(articleItem.uuid);
        if (articleItem.tag) {
            for (const item of articleItem.tag) {
                await database.tag.shared.extend(item)
            }
            if (settingCoreArticle.relationship.parent.overwrite && parentData?.tag) {
                for (const parentTagItem of parentData.tag) {
                    articleItem.tag.push(parentTagItem)
                }
            }
        }
        if (articleItem.vendor_uuid) {
            articleItem.vendor = await database.business.data.get(articleItem.vendor_uuid);
            await database.business.shared.extend(articleItem.vendor);
        }
        articleItem.promotion = await database.promotion_has_resource.data.getByResource(articleItem.uuid, "article");
        if (articleItem.promotion) {
            const promotion = [];
            for (const uuid of articleItem.promotion) {
                promotion.push(await database.promotion.data.get(uuid))
            }
            articleItem.promotion = promotion;
        }
        markField("article", articleItem)
        articleItem._resource = "article";
        return articleItem
    } catch (error) {
        throw error
    }
}

export { extend, defaultColumn }
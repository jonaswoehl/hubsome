import * as databaseFile from "../file/index.js";
import * as databaseSetting from "../setting/index.js";
import * as databaseBusiness from "../business/index.js";
import * as databaseCurrency from "../currency/index.js";
import * as databaseTaxRate from "../tax_rate/index.js";
import * as databaseUnit from "../unit/index.js";
import * as file from "../../file/index.js";
import * as core from "../../core/index.js"
import * as config from "../../../config.js";
import { extend as sharedExtend, getParent as sharedGetParent } from "../shared/data.js";
import { extendFieldData, markField } from "../field/shared.js";
const database = {
    business: databaseBusiness,
    currency: databaseCurrency,
    tax_rate: databaseTaxRate,
    unit: databaseUnit,
    file: databaseFile,
    setting: databaseSetting
}

const extendableResources = [
    {
        resource: "article",
        code: "child"
    },
    {
        resource: "tag",
        code: "tag"
    },
    {
        resource: "promotion",
        code: "promotion"
    }
]

async function extend(articleItem, options) {
    try {
        articleItem.config = JSON.parse(articleItem.config);
        articleItem.parent = null;
        articleItem.child = null;
        switch (options?.issuer) {
            case "shared_get_children":
            case "shared_extend":
                break;
            case "shared_get_parent":
                await sharedExtend(articleItem, "article", extendableResources, true);
                break;
            default:
                await sharedExtend(articleItem, "article", extendableResources);
                break;
        }
        if (!articleItem.version) {
            articleItem.parent = await sharedGetParent(articleItem.uuid, "article", "child");
            if (options?.recursive !== false) {
                const settingCoreArticle = await database.setting.core.article.get();
                if (articleItem.parent && settingCoreArticle.relationship.parent.inherit) {
                    if (!options || "parent_overwrite" in options === false || options.parent_overwrite === true) {
                        if (settingCoreArticle.relationship.parent.overwrite == true) {
                            checkParentOverwrite(articleItem, articleItem.parent);
                            function checkParentOverwrite(item, parent) {
                                if (!item || !parent) {
                                    return
                                }
                                for (const key in item) {
                                    switch (key) {
                                        case "child":
                                        case "version":
                                            continue;
                                        default:
                                            if (item[key] === null || item[key] === "") {
                                                item[key] = parent[key]
                                            }
                                            if (typeof item[key] === "object" && typeof parent[key] === "object") {
                                                checkParentOverwrite(item[key], parent[key])
                                            }
                                            break;
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        articleItem.file = {
            media: {
                avatar: await database.file.all.getByPathRegex(file.utility.createMediaPathRelative("article", articleItem.uuid, "avatar")),
                custom: await database.file.all.getByPathRegex(file.utility.createMediaPathRelative("article", articleItem.uuid, "custom"))
            }
        }
        await sharedExtend(articleItem.file, "article", [{
            resource: "file",
            code: "file"
        }])
        const cacheCoreSetting = core.cache.core.get("setting", false);
        const urlRoot = cacheCoreSetting.core.link.root.url ?? "";
        for (const mediaType in articleItem.file.media) {
            if (!articleItem.file.media[mediaType]) {
                continue
            }
            for (const item of articleItem.file.media[mediaType]) {
                item.url = `${urlRoot}/${config.app.media.directory}${item.path}/${item.name}.${item.extension}`;
            }
        }
        if (articleItem.vendor_uuid) {
            articleItem.vendor = await database.business.data.get(articleItem.vendor_uuid);
            if (articleItem.vendor) {
                await database.business.shared.extend(articleItem.vendor);
            }
        }
        markField("article", articleItem);
        await extendFieldData(articleItem);
        if (articleItem.currency_uuid) {
            articleItem.currency = await database.currency.data.get(articleItem.currency_uuid);
        }
        if (articleItem.unit_uuid) {
            articleItem.unit = await database.unit.data.get(articleItem.unit_uuid);
        }
        if (articleItem.tax_rate_uuid) {
            articleItem.tax_rate = await database.tax_rate.data.get(articleItem.tax_rate_uuid);
        }
        articleItem._resource = "article";
        return articleItem
    } catch (error) {
        throw error
    }
}

export { 
    extend,
    extendableResources
}
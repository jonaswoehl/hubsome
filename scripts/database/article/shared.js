import * as articleHasResource from "../article_has_resource/index.js";
import * as databaseFile from "../file/index.js";
import * as databaseSetting from "../setting/index.js";
import * as file from "../../file/index.js";
import * as core from "../../core/index.js"
import * as config from "../../../config.js";
import path from "path";
const database = {
    articleHasResource: articleHasResource,
    file: databaseFile,
    setting: databaseSetting
}

const defaultColumn = ["id", "uuid", "reference_number", "name", "type", "config", "active", "description", "price_cost", "price_sales", "created_at", "created_by", "updated_at", "updated_by", "version"];

function extend(articleItem) {
    return new Promise(async function (resolve, reject) {
        try {
            markCustom(articleItem);
            articleItem.config = JSON.parse(articleItem.config);
            for (const key in articleItem) {
                if (defaultColumn.includes(key) === true) {
                    continue
                }
                const regexSubdivided = /__/gm;
                if (regexSubdivided.test(key) === true) {
                    const keyComponent = key.split(regexSubdivided);
                    const keyMain = keyComponent[0];
                    const keyTarget = keyComponent[1];
                    // if (keyMain in articleItem) {
                    //    throw "key already exists"
                    // }
                    if (typeof articleItem[keyMain] !== "object" || articleItem[keyMain] === null) {
                        articleItem[keyMain] = {};
                    }
                    articleItem[keyMain][keyTarget] = articleItem[key];
                    delete articleItem[key];
                }
            }
            resolve(articleItem);
        } catch (error) {
            reject(error)
        }
    })
}

function extendWithResource(articleItem) {
    return new Promise(async function (resolve, reject) {
        try {
            const settingCoreArticle = await database.setting.core.article.get();
            const parentData = await database.articleHasResource.article.getArticleParent(articleItem.uuid);
            if (parentData !== null && settingCoreArticle.relationship.parent.inherit == true) {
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
            articleItem.parent = parentData;
            articleItem.children = await database.articleHasResource.article.getArticleChildren(articleItem.uuid);
            articleItem.file = {
                media: {
                    avatar: await database.file.all.getByPathRegex(file.utility.createMediaPathRelative("article", articleItem.uuid, "avatar")),
                    custom: await database.file.all.getByPathRegex(file.utility.createMediaPathRelative("article", articleItem.uuid, "custom"))
                },
                file: await database.articleHasResource.file.getFile(articleItem.uuid)
            };
            const cacheCoreSetting = core.cache.core.get("setting");
            const urlRoot = cacheCoreSetting.core.link.root.url !== null ? cacheCoreSetting.core.link.root.url : config.app.url;
            if (articleItem.file.media.avatar !== null) {
                for (const avatar of articleItem.file.media.avatar) {
                    avatar.url = path.join(urlRoot, config.app.media.directory + avatar.path, avatar.name + avatar.extension);
                    // avatar.url = path.join(urlRoot, "download", avatar.uuid)
                }
            }
            articleItem.membership = await database.articleHasResource.membership.getMembership(articleItem.uuid);
            articleItem.tag = await database.articleHasResource.tag.getTag(articleItem.uuid);
            resolve(articleItem)
        } catch (error) {
            reject(error)
        }
    })
}

function markCustom(articleItem) {
    articleItem.custom = [];
    Object.keys(articleItem).forEach(function (item) {
        if (item !== "custom" && defaultColumn.some(function (defaultColumnItem) {
            return defaultColumnItem == item
        }) == false) {
            articleItem.custom.push(item)
        }
    })
}

export { extend, extendWithResource, defaultColumn }
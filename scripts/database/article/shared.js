import * as articleHasResource from "../article_has_resource/index.js";
import * as databaseFile from "../file/index.js";
import * as databaseSetting from "../setting/index.js";
import * as databaseField from "../field/index.js";
import * as file from "../../file/index.js";
import * as core from "../../core/index.js"
import * as config from "../../../config.js";
import path from "path";
const database = {
    articleHasResource: articleHasResource,
    field: databaseField,
    file: databaseFile,
    setting: databaseSetting
}

const defaultColumn = ["id", "uuid", "reference_number", "name", "type", "config", "active", "description", "price_cost", "price_sales", "created_at", "created_by", "updated_at", "updated_by", "version"];
function extend(articleItem, options) {
    return new Promise(async function (resolve, reject) {
        try {
            articleItem.config = JSON.parse(articleItem.config);
            const settingCoreArticle = await database.setting.core.article.get();
            const parentData = await database.articleHasResource.article.getArticleParent(articleItem.uuid);
            if (parentData !== null && settingCoreArticle.relationship.parent.inherit == true) {
                if (options === undefined || "parent_overwrite" in options === false || options.parent_overwrite === true) {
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
                    avatar.url = new URL(path.join(config.app.media.directory + avatar.path, avatar.name + avatar.extension), urlRoot);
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

export { extend, defaultColumn }
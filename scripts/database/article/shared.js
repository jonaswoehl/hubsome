import * as articleHasResource from "../article_has_resource/index.js";
import * as shared from "../../shared/index.js";
const database = {
  articleHasResource: articleHasResource
}

const defaultColumn = ["id", "uuid", "reference_number", "name", "type", "config", "active", "description_external", "description_internal", "created_at", "created_by", "updated_at", "updated_by", "version"];

function extend(articleItem, options) {
    return new Promise(async function(resolve, reject) {
        try {
            articleItem.config = JSON.parse(articleItem.config);
            markCustom(articleItem);
            if (typeof options !== "undefined") {
              if ("relations" in options && options.relations == false) {
                resolve(articleItem)
              }
            } else {
              articleItem.parent = await database.articleHasResource.article.getArticleParent(articleItem.uuid);
              articleItem.children = await database.articleHasResource.article.getArticleChildren(articleItem.uuid);
              resolve(articleItem)
            }
        } catch(error) {
            reject(error)
        }
    })
}

function markCustom(articleItem) {
    articleItem.custom = [];
    Object.keys(articleItem).forEach(function(item) {
      if (item !== "custom" && defaultColumn.some(function(defaultColumnItem) {
        return defaultColumnItem == item
      }) == false) {
        articleItem.custom.push(item)
      }
    })
}

export {extend, defaultColumn}
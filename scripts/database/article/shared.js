import * as articleHasResource from "../article_has_resource/index.js";
import * as databaseFile from "../file/index.js";
import * as file from "../../file/index.js";
import * as shared from "../../shared/index.js";
const database = {
  articleHasResource: articleHasResource,
  file: databaseFile
}

const defaultColumn = ["id", "uuid", "reference_number", "name", "type", "config", "active", "description", "price_cost", "price_sales", "created_at", "created_by", "updated_at", "updated_by", "version"];

function extend(articleItem) {
    return new Promise(async function(resolve, reject) {
        try {
            articleItem.config = JSON.parse(articleItem.config);
            markCustom(articleItem);
            resolve(articleItem);
        } catch(error) {
            reject(error)
        }
    })
}

function extendWithResource(articleItem) {
  return new Promise(async function(resolve, reject) {
    try {
      articleItem.parent = await database.articleHasResource.article.getArticleParent(articleItem.uuid);
      articleItem.children = await database.articleHasResource.article.getArticleChildren(articleItem.uuid);
      articleItem.file = await database.articleHasResource.file.getFile(articleItem.uuid);
      if (articleItem.file === null) {
          articleItem.file = {
              media: {
                  custom: null
              }
          }
      }
      articleItem.file.media = {
          custom: await database.file.all.getByPathRegex(file.utility.createMediaPathRelative("article", articleItem.uuid, "custom"))
      };
      articleItem.membership = await database.articleHasResource.membership.getMembership(articleItem.uuid);
      articleItem.tag = await database.articleHasResource.tag.getTag(articleItem.uuid);
      resolve(articleItem)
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

export {extend, extendWithResource, defaultColumn}
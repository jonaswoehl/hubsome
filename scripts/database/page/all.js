// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as pageHasResource from "../page_has_resource/index.js";
import * as setting from "../setting/index.js";
const database = {
  pageHasResource: pageHasResource,
  setting: setting
}
import * as shared from "../../shared/index.js";
import * as route from "../../route/index.js";

function get(locale) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM page"
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        const collection = await database.setting.core.link.getCollectionAll();
        await Promise.all(results.map(async function(item) {
          let pageTag = await database.pageHasResource.tag.getTag(item.uuid);
          item.url = await route.site.getUrl(item, pageTag, collection, locale);
          item.audience = JSON.parse(item.audience)
        }))
        resolve(results)
      }
    })
  })
}

export {get};
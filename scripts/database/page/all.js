// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup"),
  setting: require("../setting"),
  pageHasResource: require("../page_has_resource")
}
const shared = require("../../shared");
const route = require("../../route");


function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM page"
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        let collection = await database.setting.core.link.getCollectionAll();
        await Promise.all(results.map(async function(item) {
          let pageTag = await database.pageHasResource.tag.getTag(item.uuid);
          item.url = await route.site.getUrl(item, pageTag, collection)
        }))
        resolve(results)
      }
    })
  })
}

module.exports = {
  get: get
}

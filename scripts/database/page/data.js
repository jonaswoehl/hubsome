// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  history: require("../history"),
  setup: require("../setup"),
  setting: require("../setting"),
  pageHasResource: require("../page_has_resource")
}
const shared = require("../../shared");
const route = require("../../route");

function create(slug, title, html, css, js, restricted, published, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    database.setup.connection.query({
      sql: "INSERT INTO page (uuid, slug, title, html, css, js, restricted, published, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, slug, title, html, css, js, restricted, published, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("page", uuid, "create");
        resolve();
      }
    })
  })
}

function getUrl(pageData) {
  return new Promise(async function(resolve, reject) {
    try {
      let collection = await database.setting.core.link.getCollectionAll();
      let pageTag = await database.pageHasResource.tag.getTag(pageData.uuid);
      let url = await route.site.getUrl(pageData, pageTag, collection);
      resolve(url)
    } catch(error) {
      reject(error)
    }
  })
}

function get(pageUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM page WHERE uuid=?",
      values: [pageUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          results[0].url = await getUrl(results[0])
          resolve(results[0])
        } else {
          resolve()
        }
      }
    })
  })
}

function getBySlug(slug) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM page WHERE slug=?",
      values: [slug]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          results[0].url = await getUrl(results[0])
          resolve(results[0])
        } else {
          resolve()
        }
      }
    })
  })
}

function update(pageUuid, slug, title, html, css, js, restricted, published, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE page SET slug=?, title=?, html=?, css=?, js=?, restricted=?, published=?, updated_by=? WHERE uuid=?",
      values: [slug, title, html, css, js, restricted, published, userUuid, pageUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

module.exports = {
  create: create,
  get: get,
  getBySlug: getBySlug,
  update: update
}

// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  history: require("../history"),
  setup: require("../setup")
}
const shared = require("../../shared");

function create(name, slug, descriptionExternal, descriptionInternal, internal, active, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    database.setup.connection.query({
      sql: "INSERT INTO tag (uuid, name, slug, description_external, description_internal, internal, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, name, slug, descriptionExternal, descriptionInternal, internal, active, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("tag", uuid, "create");
        resolve();
      }
    })
  })
}

function get(tagUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM tag WHERE uuid=?",
      values: [tagUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function getBySlug(slug) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM tag WHERE slug=?",
      values: [slug]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function getPageCount(tagUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT COUNT(*) FROM page_has_resource WHERE resource=? AND resource_uuid=?",
      values: ["tag", tagUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
      }
    })
  })
}

function getPostCount(tagUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT COUNT(*) FROM post_has_resource WHERE resource=? AND resource_uuid=?",
      values: ["tag", tagUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
      }
    })
  })
}

function update(tagUuid, name, slug, descriptionExternal, descriptionInternal, internal, active, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE tag SET name=?, slug=?, description_external=?, description_internal=?, internal=?, active=?, updated_by=? WHERE uuid=?",
      values: [name, slug, descriptionExternal, descriptionInternal, internal, active, userUuid, tagUuid]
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
  getPageCount: getPageCount,
  getPostCount: getPostCount,
  update: update
}

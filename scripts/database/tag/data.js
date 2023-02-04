// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as event from "../event/index.js";
const database = {
  event: event
}
import * as shared from "../../shared/index.js";


function create(name, slug, descriptionExternal, descriptionInternal, internal, active, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    connection.query({
      sql: "INSERT INTO tag (uuid, name, slug, description_external, description_internal, internal, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, name, slug, descriptionExternal, descriptionInternal, internal, active, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.event.data.create("tag", uuid, "create");
        resolve();
      }
    })
  })
}

function get(tagUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM tag WHERE uuid=?",
      values: [tagUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          resolve(results[0])
        } else {
          resolve(null)
        }
      }
    })
  })
}

function getBySlug(slug) {
  return new Promise(function(resolve, reject) {
    connection.query({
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
    connection.query({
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
    connection.query({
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
    connection.query({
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

export {create, get, getBySlug, getPageCount, getPostCount, update};
// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as history from "../history/index.js";
const database = {
  history: history
}
import * as shared from "../../shared/index.js";

function create(slug, title, html, css, js, excerpt, active, featured, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    connection.query({
      sql: "INSERT INTO post (uuid, slug, title, html, css, js, excerpt, active, featured, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, slug, title, html, css, js, excerpt, active, featured, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("post", uuid, "create");
        resolve();
      }
    })
  })
}

function get(postUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM post WHERE uuid=?",
      values: [postUuid]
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
    connection.query({
      sql: "SELECT * FROM post WHERE slug=?",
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

function update(postUuid, slug, title, html, css, js, excerpt, active, featured, userUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "UPDATE post SET slug=?, title=?, html=?, css=?, js=?, excerpt=?, active=?, featured=?, updated_by=? WHERE uuid=?",
      values: [slug, title, html, css, js, excerpt, active, featured, userUuid, postUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

export {create, get, getBySlug, update};
// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as event from "../event/index.js";
import * as pageShared from "./shared.js";
import * as pageHasResource from "../page_has_resource/index.js";
import * as setting from "../setting/index.js";
const database = {
  event: event,
  page: {
    shared: pageShared
  },
  pageHasResource: pageHasResource,
  setting: setting
}
import * as shared from "../../shared/index.js";
import * as route from "../../route/index.js";

function create(slug, title, html, css, js, restricted, published, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    connection.query({
      sql: "INSERT INTO page (uuid, slug, title, html, css, js, restricted, published, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, slug, title, html, css, js, restricted, published, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.event.data.create("page", uuid, "create");
        resolve();
      }
    })
  })
}

function get(pageUuid, locale) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM page WHERE uuid=?",
      values: [pageUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          await database.page.shared.extend(results[0])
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
      sql: "SELECT * FROM page WHERE slug=?",
      values: [slug]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          await database.page.shared.extend(results[0])
          resolve(results[0])
        } else {
          resolve(null)
        }
      }
    })
  })
}

function update(pageUuid, slug, title, description, html, css, js, audience, restricted, published, userUuid) {
  return new Promise(function(resolve, reject) {
    if (Array.isArray(audience) === false || audience.length === 0) {
      audience = null
    }
    connection.query({
      sql: "UPDATE page SET slug=?, title=?, description=?, html=?, css=?, js=?, audience=?, restricted=?, published=?, updated_by=? WHERE uuid=?",
      values: [slug, title, description, html, css, js, JSON.stringify(audience), restricted, published, userUuid, pageUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function updateHtml(postUuid, html) {
  return new Promise(function(resolve, reject) {
    if (html === "") {
      html = null
    }
    connection.query({
      sql: "UPDATE page SET html=? WHERE uuid=?",
      values: [html, postUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function updateCss(postUuid, css) {
  return new Promise(function(resolve, reject) {
    if (css === "") {
      css = null
    }
    connection.query({
      sql: "UPDATE page SET css=? WHERE uuid=?",
      values: [css, postUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function updateJs(postUuid, js) {
  return new Promise(function(resolve, reject) {
    if (js === "") {
      js = null
    }
    connection.query({
      sql: "UPDATE page SET js=? WHERE uuid=?",
      values: [js, postUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function updateProperty(uuid, property, value) {
  return new Promise(function(resolve, reject) {
      connection.query({
          sql: "UPDATE page SET ??=? WHERE uuid=?",
          values: [property, value, uuid]
      }, function(error, results, fields) {
          if (error) {
              reject(error)
          } else {
              resolve()
          }
      })
  })
}

export {create, get, getBySlug, update, updateHtml, updateCss, updateJs, updateProperty};
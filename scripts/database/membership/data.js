/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database
*/
import connection from "../setup/connection.js";
import * as history from "../history/index.js";
const database = {
  history: history
}
import * as shared from "../../shared/index.js";

function create(name, descriptionExternal, descriptionInternal, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    connection.query({
      sql: "INSERT INTO membership (uuid, name, description_external, description_internal, created_by) VALUES (?, ?, ?, ?, ?)",
      values: [uuid, name, descriptionExternal, descriptionInternal, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("membership", uuid, "create");
        resolve();
      }
    })
  })
}

/*
get an array of all registered businesses
Usage:
  membership.data.getAll();
*/
function get(membershipUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM membership WHERE uuid=?",
      values: [membershipUuid]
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

function getBusiness(membershipUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM business WHERE membership_uuid=?",
      values: [membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getBusinessCount(membershipUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT COUNT(*) FROM business WHERE membership_uuid=?",
      values: [membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
      }
    })
  })
}

function getPageCount(membershipUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT COUNT(*) FROM page_has_resource WHERE resource=? AND resource_uuid=?",
      values: ["membership", membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
      }
    })
  })
}

function getPostCount(membershipUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT COUNT(*) FROM post_has_resource WHERE resource=? AND resource_uuid=?",
      values: ["membership", membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
      }
    })
  })
}

function update(membershipUuid, name, descriptionExternal, descriptionInternal, userUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "UPDATE membership SET name=?, description_external=?, description_internal=?, updated_by=? WHERE uuid=?",
      values: [name, descriptionExternal, descriptionInternal, userUuid, membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

export {create, get, getBusiness, getBusinessCount, getPageCount, getPostCount, update};
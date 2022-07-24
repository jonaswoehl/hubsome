// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as membership from "../membership/index.js";
import * as post from "../post/index.js";
const database = {
  membership: membership,
  post: post
}
import * as shared from "../../shared/index.js";

function clear(postUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM post_has_resource WHERE post_uuid=? AND resource=?",
      values: [postUuid, "membership"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getPost(membershipUuid) {
  return new Promise(async function(resolve, reject) {
    if (membershipUuid) {
      function getPostUuid(membershipUuid) {
        return new Promise(function(resolve, reject) {
          connection.query({
            sql: "SELECT * FROM post_has_resource WHERE resource_uuid=? AND resource=?",
            values: [membershipUuid, "membership"]
          }, function(error, results, fields) {
            if (error) {
              reject(error)
            } else {
              resolve(results)
            }
          })
        })
      }
      let postUuid = await getPostUuid(membershipUuid);
      let tmpArray = [];
      if (postUuid.length > 0) {
        await Promise.all(postUuid.map(async function(item) {
          tmpArray.push(await database.post.data.get(item.post_uuid));
        }));
      }
      resolve(tmpArray)
    } else {
      resolve(null)
    }
  })
}

function getMembership(postUuid) {
  return new Promise(async function(resolve, reject) {
    // get all memberships associated with the post
    function getMembershipUuid(postUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM post_has_resource WHERE post_uuid=? AND resource=?",
          values: [postUuid, "membership"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let membershipUuid = await getMembershipUuid(postUuid);
    if (membershipUuid.length > 0) {
      let tmpArray = [];
      await Promise.all(membershipUuid.map(async function(item) {
        tmpArray.push(await database.membership.data.get(item.resource_uuid))
      }))
      resolve(tmpArray)
    } else {
      resolve(null)
    }
  })
}

function removePost() {

}

function removeMembership() {

}

function update(postUuid, membershipArray) {
  return new Promise(async function(resolve, reject) {
    // clear all entries associated with the post uuid
    await clear(postUuid);
    if (Array.isArray(membershipArray) && membershipArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted into the array
      membershipArray.forEach(function(item) {
        insertArray.push([postUuid, item, "membership"])
      })
      connection.query({
        sql: "INSERT INTO post_has_resource (post_uuid, resource_uuid, resource) VALUES ?",
        values: [insertArray]
      }, function(error, results, fields) {
        if (error) {
          reject(error)
        } else {
          resolve()
        }
      })
    } else {
      resolve()
    }
  })
}

export {clear, getPost, getMembership, removePost, removeMembership, update};
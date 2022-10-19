// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import path from "path";
import connection from "../setup/connection.js";
import * as advisor from "../advisor/index.js";
import * as business from "../business/index.js";
import * as member from "../member/index.js";
import * as user from "../user/index.js";
const database = {
  advisor: advisor,
  business: business,
  member: member,
  user: user
}
import * as shared from "../../shared/index.js";

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM session"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          resolve(results)
        } else {
          resolve(null)
        }
      }
    })
  })
}

function getResource(resource) {
  return new Promise(async function(resolve, reject) {
    try {
      // get all registered sessions
      const sessionAll = await get();
      if (sessionAll.length > 0) {
        const resourceArray = [];
        await Promise.all(sessionAll.map(async function(sessionItem) {
          sessionItem.data = JSON.parse(sessionItem.data);
          if (resource in sessionItem.data) {
            let resourceData = await database[resource].data.get(sessionItem.data[resource].uuid);
            if ("business_uuid" in resourceData && resourceData.business_uuid !== null) {
              resourceData.business = await database.business.data.get(sessionItem.data[resource].business_uuid);
            }
            resourceData.session = sessionItem;
            resourceArray.push(resourceData)
          }
        }))
        resolve(resourceArray)
      } else {
        resolve(null)
      }
    } catch(error) {
      reject(error)
    }
  })
}

export {get, getResource};
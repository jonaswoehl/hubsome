/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. setup.connection
*/
import connection from "../setup/connection.js";
import * as advisor from "../advisor/index.js";
import * as business from "../business/index.js";
const database = {
  advisor: advisor,
  business: business
}

import * as shared from "../../shared/index.js";

/*
clears all links between a business and its advisors
used e.g. in the course of updating the links by clearing and rewriting them all
usage:
  businessHasAdvisor.clear([businessUuid])
*/
function clear(businessUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM business_has_resource WHERE business_uuid=? AND resource=?",
      values: [businessUuid, "advisor"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

/*
returns an array of all linked advisors of a certain business by its uuid
usage:
  businessHasAdvisor.getAdvisor(businessUuid)
*/
function getAdvisor(businessUuid) {
  return new Promise(async function(resolve, reject) {
    const advisorUuid = await getAdvisorUuid(businessUuid);
    if (advisorUuid !== null) {
      const tmpArray = [];
      for (const advisorUuidItem of advisorUuid) {
        const advisorData = await database.advisor.data.get(advisorUuidItem);
        tmpArray.push(advisorData)
      }
      resolve(tmpArray);
    } else {
      resolve(null)
    }
  })
}


function getAdvisorUuid(businessUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM business_has_resource WHERE business_uuid=? AND resource=?",
      values: [businessUuid, "advisor"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          const uuid = [];
          for (const resultItem of results) {
            uuid.push(resultItem.resource_uuid)
          }
          resolve(uuid)
        } else {
          resolve(null)
        }
      }
    })
  })
}
/*
returns an array of all linked businesses to an advisor by his uuid
usage:
  businessHasAdvisor.getBusiness([advisorUuid])
*/
function getBusiness(advisorUuid) {
  return new Promise(async function(resolve, reject) {
    async function getBusinessUuid(advisorUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM business_has_resource WHERE resource_uuid=? AND resource=?",
          values: [advisorUuid, "advisor"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }

    let businessUuid = await getBusinessUuid(advisorUuid);
    let tmpArray = null;
    if (businessUuid.length > 0) {
      tmpArray = [];
      await Promise.all(businessUuid.map(async function(item) {
        tmpArray.push(await database.business.data.get(item.business_uuid))
      }))
    };
    resolve(tmpArray);
  })
}

function removeAdvisor(advisorUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM business_has_resource WHERE resource_uuid=? AND resource=?",
      values: [advisorUuid, "advisor"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function removeBusiness(businessUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM business_has_resource WHERE business_uuid=? AND resource=?",
      values: [businessUuid, "advisor"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

/*
updates the links of a business and its advisors by deleting all links and rewriting them
usage:
  businessHasAdvisor.update([businessUuid], [advisorArray])
*/
function update(businessUuid, advisorArray) {
  return new Promise(async function(resolve, reject) {
    // clear all entries associated with the business uuid
    await clear(businessUuid);
    if (advisorArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted to the array
      advisorArray.forEach(function(item) {
        insertArray.push([businessUuid, item, "advisor"])
      })
      connection.query({
        sql: "INSERT INTO business_has_resource (business_uuid, resource_uuid, resource) VALUES ?",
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

export {clear, getAdvisor, getBusiness, removeAdvisor, removeBusiness, update};
/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  advisor: require("../advisor"),
  business: require("../business"),
  setup: require("../setup")
}
const shared = require("../../shared");

/*
clears all links between a business and its advisors
used e.g. in the course of updating the links by clearing and rewriting them all
usage:
  database.businessHasAdvisor.clear([businessUuid])
*/
function clear(businessUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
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
  database.businessHasAdvisor.getAdvisor(businessUuid)
*/
function getAdvisor(businessUuid) {
  return new Promise(async function(resolve, reject) {
    function getAdvisorUuid(businessUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM business_has_resource WHERE business_uuid=? AND resource=?",
          values: [businessUuid, "advisor"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let advisorUuid = await getAdvisorUuid(businessUuid);
    let tmpArray = [];
    if (advisorUuid.length > 0) {
      await Promise.all(advisorUuid.map(async function(item) {
        tmpArray.push(await database.advisor.data.get(item.resource_uuid))
      }))
    }
    resolve(tmpArray);
  })
}

/*
returns an array of all linked businesses to an advisor by his uuid
usage:
  database.businessHasAdvisor.getBusiness([advisorUuid])
*/
function getBusiness(advisorUuid) {
  return new Promise(async function(resolve, reject) {
    async function getBusinessUuid(advisorUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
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
    let tmpArray = [];
    if (businessUuid.length > 0) {
      await Promise.all(businessUuid.map(async function(item) {
        tmpArray.push(await database.business.data.get(item.business_uuid))
      }))
    };
    resolve(tmpArray);
  })
}

function removeAdvisor(advisorUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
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
    database.setup.connection.query({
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
  database.businessHasAdvisor.update([businessUuid], [advisorArray])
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
      database.setup.connection.query({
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

module.exports = {
  clear: clear,
  getAdvisor: getAdvisor,
  getBusiness: getBusiness,
  removeAdvisor: removeAdvisor,
  removeBusiness: removeBusiness,
  update: update
}

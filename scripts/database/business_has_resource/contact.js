/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. setup.connection
*/
import connection from "../setup/connection.js";
import * as member from "../member/index.js";
import * as business from "../business/index.js";
const database = {
  member: member,
  business: business
}

import * as shared from "../../shared/index.js";

/*
clears all links between a business and its members
used e.g. in the course of updating the links by clearing and rewriting them all
usage:
  businessHasMember.clear([businessUuid])
*/
function clear(businessUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM business_has_resource WHERE business_uuid=? AND resource=?",
      values: [businessUuid, "member"]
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
returns an array of all linked members of a certain business by its uuid
usage:
  businessHasMember.getMember(businessUuid)
*/
function getMember(businessUuid) {
  return new Promise(async function(resolve, reject) {
    const memberUuid = await getMemberUuid(businessUuid);
    if (memberUuid !== null) {
      const tmpArray = [];
      if (memberUuid.length > 0) {
        for (const memberUuidItem of memberUuid) {
          const memberData = await database.member.data.get(memberUuidItem);
          tmpArray.push(memberData)
        }
        resolve(tmpArray)
      }      
    } else {
      resolve(null)
    }
  })
}

function getMemberUuid(businessUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM business_has_resource WHERE business_uuid=? AND resource=?",
      values: [businessUuid, "member"]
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
returns an array of all linked businesses to an member by his uuid
usage:
  businessHasMember.getBusiness([memberUuid])
*/
function getBusiness(memberUuid) {
  return new Promise(async function(resolve, reject) {
    async function getBusinessUuid(memberUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM business_has_resource WHERE resource_uuid=? AND resource=?",
          values: [memberUuid, "member"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }

    let businessUuid = await getBusinessUuid(memberUuid);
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

function removeMember(memberUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM business_has_resource WHERE resource_uuid=? AND resource=?",
      values: [memberUuid, "member"]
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
      values: [businessUuid, "member"]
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
updates the links of a business and its members by deleting all links and rewriting them
usage:
  businessHasMember.update([businessUuid], [memberArray])
*/
function update(businessUuid, memberArray) {
  return new Promise(async function(resolve, reject) {
    // clear all entries associated with the business uuid
    await clear(businessUuid);
    if (memberArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted to the array
      memberArray.forEach(function(item) {
        insertArray.push([businessUuid, item, "member"])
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

export {clear, getMember, getBusiness, removeMember, removeBusiness, update};
// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../../setup/connection.js";
import * as shared from "../../../shared/index.js";

class Init {
  constructor() {
    this.business = {
      uuid: null
    };
  }
}

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM setting WHERE kind=? AND type=?",
      values: ["core", "brand"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(JSON.parse(results[0].data))
      }
    })
  })
}

function getBusiness() {
  return new Promise(async function(resolve, reject) {
    const brandData = await get();
    if ("uuid" in brandData.business) {
      resolve(brandData.business.uuid)
    } else {
      resolve(null)
    }
  })
}

function updateBusiness(businessUuid) {
  return new Promise(async function(resolve, reject) {
    try {
      let brandData = await get();
      brandData.business.uuid = businessUuid;
      await update(brandData);
      resolve();
    } catch(error) {
      reject(error)
    }
  })
}

function update(data) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
      values: [JSON.stringify(data), "core", "brand"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

export {Init, get, getBusiness, updateBusiness};
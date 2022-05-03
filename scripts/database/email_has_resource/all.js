// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  advisor: require("../advisor"),
  business: require("../business"),
  division: require("../division"),
  member: require("../member"),
  membership: require("../membership"),
  role: require("../role"),
  setup: require("../setup"),
  user: require("../user")
}
const shared = require("../../shared");

function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM email_has_resource"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getByEmail(emailUuid, mode) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM email_has_resource WHERE email_uuid=?",
      values: [emailUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          // initialize the array that will hold the resources sorted by name
          let resultArray = [];
          let promises = [];
          // iterate over all resources linked to the email
          results.forEach(async function(resultItem, resultIndex) {
            // initialize the variable that will hold the information if the resource is already inside the array
            let resourcePresent = false;
            // "some" is true if at least one item of the array matches the condition
            resultArray.some(function(item) {
              // check if data of the resource is already inside of the array
              if (item.resource && item.resource == resultItem.resource) {
                // if data is already present, update the variable
                resourcePresent = true;
              }
            })
            if (resourcePresent == true) {
              // data of the resource was already present
              // get the index of the resource inside the array
              let index = resultArray.findIndex(function(item) {
                return item.resource == resultItem.resource
              })
              if (mode == "extended") {
                let resourceData = await database[resultItem.resource].data.get(resultItem.resource_uuid);
                // add the current uuid to the existing ones
                resultArray[index].data.push(resourceData);
              } else {
                // add the current uuid to the existing ones
                resultArray[index].resource_uuid.push(resultItem.resource_uuid);
              }
            } else {
              // there is no data of the resource present yet
              // initialize an object that will create the new resource in the array
              let resourceObject = {};
              // insert the data of the resource and the current uuid
              resourceObject.resource = resultItem.resource;
              if (mode == "extended") {
                resourceObject.data = [];
                let resourceData = await database[resultItem.resource].data.get(resultItem.resource_uuid);
                resourceObject.data.push(resourceData);
                resultArray.push(resourceObject);
              } else {
                resourceObject.resource_uuid = [];
                resourceObject.resource_uuid.push(resultItem.resource_uuid);
                resultArray.push(resourceObject);
              }
            }
            // make sure that all resources where processed before resolving
            if (resultIndex == results.length - 1) {
              resolve(resultArray)
            }
          })
        } else {
          // there were no resources linked to the email
          resolve(null)
        }
      }
    })
  })
}

module.exports = {
  get: get,
  getByEmail: getByEmail
}

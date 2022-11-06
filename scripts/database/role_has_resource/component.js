// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as component from "../component/index.js";
const database = {
  component: component
}
import * as shared from "../../shared/index.js";

function clear(roleUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM role_has_resource WHERE role_uuid=? AND resource=?",
      values: [roleUuid, "component"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function hasComponent(roleUuid) {
  return new Promise(async function(resolve, reject) {
    // get all component uuids linked to the role
    let componentUuid = await getComponentUuid(roleUuid);
    // get all available components and their data
    let component = await database.component.all.get();
    // initialize the object that will hold booleans if a role has a component
    let result = {};
    // iterate over all available components and check which ones are active for the role
    component.forEach(function(componentItem, componentIndex) {
      // set the default to not active
      result[componentItem.code] = false;
      // iterate over all components attached to the role
      componentUuid.forEach(function(componentUuidItem, componentUuidIndex) {
        // if a role matches, set the component to active
        if (componentItem.uuid === componentUuidItem.resource_uuid) {
          result[componentItem.code] = true;
        }
      })
    })
    resolve(result)
  })
}

function getComponent(roleUuid) {
  return new Promise(async function(resolve, reject) {
    const componentUuid = await getComponentUuid(roleUuid);
    if (componentUuid !== null) {
      const tmpArray = [];
      await Promise.all(componentUuid.map(async function(item) {
        const componentData = await database.component.data.get(item.resource_uuid);
        tmpArray.push(componentData)
      }));
      resolve(tmpArray)
    } else {
      resolve(null)
    }
  })
}

function getComponentUuid(roleUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM role_has_resource WHERE role_uuid=? AND resource=?",
      values: [roleUuid, "component"]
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

function update(roleUuid, componentArray) {
  return new Promise(async function(resolve, reject) {
    // clear all entries associated with the post uuid
    await clear(roleUuid);
    if (componentArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted into the array
      componentArray.forEach(function(item) {
        insertArray.push([roleUuid, item, "component"])
      })
      connection.query({
        sql: "INSERT INTO role_has_resource (role_uuid, resource_uuid, resource) VALUES ?",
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

export {getComponent, hasComponent, update};
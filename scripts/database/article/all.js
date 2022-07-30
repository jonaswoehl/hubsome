// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as articleShared from "./shared.js";
import { InitConfig } from "./data.js";
const database = {
  article: {
    shared: articleShared
  }
}

import { defaultColumn } from "./shared.js";

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM article"
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          await Promise.all(results.map(async function(item) {
            await database.article.shared.extend(item)
          }))
        }
        shared.debug("article results", results)
        resolve(results)
      }
    })
  })
}

function getActive() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM article WHERE active=?",
      values: [true]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          await Promise.all(results.map(async function(item) {
            await database.article.shared.extend(item)
          }))
        }
        resolve(results)
      }
    })
  })
}

function getByType(type) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM article WHERE type=?",
      values: [type]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

// --------------------
// function to update the custom properties/columns of the table
// compares the currently set custom properties/columns with the updated ones input from database.setting.core.property.update()
// --------------------
function updateProperty(property) {
  return new Promise(async function(resolve, reject) {
    let currentProperty = await getProperty();
    await Promise.all(property.map(async function(propertyItem) {
      return new Promise(async function(resolve, reject) {
        if (currentProperty.length == 0 || currentProperty.some(function(currentPropertyItem) {
          return currentPropertyItem.Field == propertyItem.code
        }) == false) {
          // does not exist yet
          await insertColumn(propertyItem.code, propertyItem.sql_type);  
        }
        // delete the sql type from the object since it does not need to be inserted into setting/core/property table record
        delete propertyItem.sql_type;
        resolve()
      })
    }))
    await Promise.all(currentProperty.map(async function(currentPropertyItem, index) {
      let propertyIndex = property.findIndex(function(item) {
        return item.code == currentPropertyItem.Field
      })
      if (propertyIndex == -1) {
        await deleteColumn(currentProperty[index].Field)
      }
    }))
    resolve()
  })
}

// --------------------
// shared function that resolves all columns in the "article" table
// --------------------
function getColumns() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SHOW COLUMNS FROM ??",
      values: ["article"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

// --------------------
// function that resolves an array of custom properties/columns
// --------------------
function getProperty() {
  return new Promise(async function(resolve, reject) {
    let columns = await getColumns();
    let currentProperty = columns.filter(function(columnItem) {
      return defaultColumn.findIndex(function(defaultColumnItem) {
        return defaultColumnItem == columnItem.Field
      }) == -1
    })
    resolve(currentProperty)
  })
}

// --------------------
// shared function that inserts a new property/column
// --------------------
function insertColumn(columnName, dataType) {
  shared.debug("insert column", {
    name: columnName,
    type: dataType
  })
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "ALTER TABLE ?? ADD ?? " + dataType,
      values: ["article", columnName]
    }, function(error, results, fields) {
      if (error) {
        shared.debug("insert error", error)
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

// --------------------
// shared function that deletes a column by its name
// --------------------
function deleteColumn(columnName) {
  return new Promise(function(resolve, reject) {
    // make sure that no original columns are deleted
    if (defaultColumn.some(function(defaultColumnItem) {
      return defaultColumnItem == columnName
    })) {
      reject("trying to delete original column")
    }
    // delete the column
    connection.query({
      sql: "ALTER TABLE ?? DROP COLUMN ??",
      values: ["article", columnName]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

// --------------------
// shared function that removes all custom properties/columns from the table
// --------------------
function clearProperty() {
  return new Promise(async function(resolve, reject) {
    let currentProperty = await getProperty();
    await Promise.all(currentProperty.map(async function(currentPropertyItem) {
      await deleteColumn(currentPropertyItem.Field)
    }))
    resolve()
  })
}

export {get, getActive, getByType, updateProperty, clearProperty};
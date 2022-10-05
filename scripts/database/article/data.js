// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as file from "../../file/index.js";
import * as articleShared from "./shared.js";
const database = {
  article: {
    shared: articleShared
  }
}

class InitConfig {
  constructor() {
    this.property = null
  }
}

function create(data) {
  return new Promise(function(resolve, reject) {
    const uuid = "uuid" in data ? data.uuid : shared.uuid.create();
    connection.query({
      sql: "INSERT INTO article (uuid, reference_number, name, type, config, active, description, created_by) VALUES(?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, data.reference_number, data.name, data.type, data.config, data.active, data.description, data.user_uuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function get(uuid, options) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM article WHERE uuid=?",
      values: [uuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          if (typeof options == "object") {
            if ("relations" in options && options.relations == false) {
              await database.article.shared.extend(results[0], {
                relations: false
              });
              resolve(results[0])
            }
          } else {
            await database.article.shared.extend(results[0]);
            resolve(results[0]);
          }
          
        } else {
          resolve(null)
        }
      }
    })
  })
}

function getActive(uuid, options) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM article WHERE uuid=? AND active=?",
      values: [uuid, true]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          if (typeof options == "object") {
            if ("relations" in options && options.relations == false) {
              await database.article.shared.extend(results[0], {
                relations: false
              });
              resolve(results[0])
            }
          } else {
            await database.article.shared.extend(results[0]);
            resolve(results[0]);
          }
          
        } else {
          resolve(null)
        }
      }
    })
  })
}

function getByReferenceNumber(referenceNumber) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM article WHERE reference_number=?",
      values: [referenceNumber]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          await database.article.shared.extend(results[0]);
          resolve(results[0]);
        } else {
          resolve(null)
        }
      }
    })
  })
}

function update(uuid, referenceNumber, name, description, priceCost, priceSales, version, active, property, userUuid) {
  return new Promise(async function(resolve, reject) {
    if (property !== null) {
      await updateProperty(uuid, property)
    }
    connection.query({
      sql: "UPDATE article SET reference_number=?, name=?, description=?, price_cost=?, price_sales=?, version=?, active=?, updated_by=? WHERE uuid=?",
      values: [referenceNumber, name, description, priceCost, priceSales, version, active, userUuid, uuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function migrate(fileBuffer, fileType) {
  return new Promise(async function(resolve, reject) {
    let workbook = await file.table.read(fileBuffer, fileType);
    let worksheet = workbook.worksheets[0];
    let insertData = [];
    let columnData = [];
    // get all columns
    for (var i = 0; i < worksheet.columnCount; i++) {
      let column = worksheet.getColumn(i + 1);
      columnData.push(column.values[1])
    };
    worksheet.eachRow(function(row, rowNumber) {
      if (rowNumber !== 1) {
        let rowData = {};
        row.eachCell( {includeEmpty: true}, function(cell, cellNumber) {
          let columnIndex = cellNumber - 1;
          rowData[columnData[columnIndex]] = cell.value;
        })
        insertData.push(rowData);
      }
    })
    await Promise.all(insertData.map(async function(item) {
      await create({
        reference_number: item.reference_number,
        name: item.name,
        type: item.type,
        config: null,
        active: true,
        description: null,
        description_internal: null,
        user_uuid: "import"
      })
    }))
    resolve();
  })
}

function updateProperty(uuid, property) {
  return new Promise(async function(resolve, reject) {
    let sqlQuery = "UPDATE article SET";
    let values = [];
    property.forEach(function(propertyItem, index) {
      if (index !== 0) {
        sqlQuery += ","
      }
      sqlQuery += ` ${propertyItem.code}=?`;
      values.push(propertyItem.value)
    })
    sqlQuery += " WHERE uuid=?";
    values.push(uuid);
    connection.query({
      sql: sqlQuery,
      values: values
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function updateConfig(uuid, config) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "UPDATE article SET config=? WHERE uuid=?",
      values: [JSON.stringify(config), uuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

export {InitConfig, create, get, getActive, getByReferenceNumber, update, migrate, updateConfig};
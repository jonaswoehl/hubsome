/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database
*/
import connection from "../setup/connection.js";
import * as history from "../history/index.js";
import * as country from "../country/index.js";
const database = {
  history: history,
  country: country
}
import * as file from "../../file/index.js";
import * as shared from "../../shared/index.js";

/*
creates a new business in the database
usage:
  busines.data.get([businessUuid])
*/
function create(name, alias, street, streetNumber, postalCode, city, countryUuid, referenceNumber, website, membershipUuid, active, emailUpdate, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    connection.query({
      sql: "INSERT INTO business (uuid, name, alias, street, street_number, postal_code, city, country_uuid, reference_number, website, membership_uuid, active, email_update, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, name, alias, street, streetNumber, postalCode, city, countryUuid, referenceNumber, website, membershipUuid, active, emailUpdate, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("business", uuid, "create");
        resolve()
      }
    })
  })
}

/*
returns all data from a business entry in the database
usage:
  busines.data.get([businessUuid])
*/
function get(businessUuid) {
  return new Promise(function(resolve, reject) {
    if (businessUuid) {
      connection.query({
        sql: "SELECT * FROM business WHERE uuid=?",
        values: [businessUuid]
      }, async function(error, results, fields) {
        if (error) {
          reject(error)
        } else {
          if (results.length > 0) {
            let result = results[0];
            if ("country_uuid" in result && result.country_uuid !== null) {
              result.country = await database.country.data.get(result.country_uuid);
            }
            resolve(result)
          } else {
            resolve(null)
          }
        }
      })
    } else {
      resolve(null)
    }
  })
}


/*
returns an array of all members associated to the given business
usage:
  business.data.getMember([businessUuid])
*/
function getMember(businessUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM member WHERE business_uuid=?",
      values: [businessUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

/*
returns the count of members linked with a given business
usage:
  business.data.getMemberCount([businessUuid]);
*/
function getMemberCount(businessUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT COUNT(*) FROM member WHERE business_uuid=?",
      values: [businessUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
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
    insertData.forEach(async function(item) {
      await create(item.name, item.street, item.street_number, item.postal_code, item.city, item.country_uuid, item.reference_number, item.membership_uuid, item.active, item.email_update, item.created_by)
    })
    resolve();
  })
}

function remove(businessUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM business WHERE uuid=?",
      values: [businessUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

/*
update the record of a business
*/
function update(businessUuid, name, alias, street, streetNumber, postalCode, city, countryUuid, referenceNumber, website, membershipUuid, emailUpdate, active, userUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "UPDATE business SET name=?, alias=?, street=?, street_number=?, postal_code=?, city=?, country_uuid=?, reference_number=?, website=?, membership_uuid=?, email_update=?, active=?, updated_by=? WHERE uuid=?",
      values: [name, alias, street, streetNumber, postalCode, city, countryUuid, referenceNumber, website, membershipUuid, emailUpdate, active, userUuid, businessUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

export {create, get, getMemberCount, getMember, migrate, remove, update};
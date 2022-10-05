// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. setup.connection
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as membership from "../membership/index.js";
import * as setup from "../setup/index.js";
const database = {
  membership: membership,
  setup: setup
}
import * as file from "../../file/index.js";
import * as shared from "../../shared/index.js";

// --------------------------------------------------
// get an array of all registered businesses
// usage: business.all.get();
// --------------------------------------------------
function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM business ORDER BY name ASC"
    }, async function(error, results, fields) {
      if (error) {
        reject(error);
      } else {
        await Promise.all(results.map(async function(item) {
          if (item.membership_uuid !== null) {
            item.membership = await database.membership.data.get(item.membership_uuid)
          }
        }))
        resolve(results);
      }
    })
  })
}

function getActive() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM business WHERE active=?",
      values: [true]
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

function getByMembership(membershipUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM business WHERE membership_uuid=?",
      values: [membershipUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

// --------------------------------------------------
// write all available data of all businesses to a table
// usage: business.all.toTable([sheetName], [fileType]);
// --------------------------------------------------
function toTable(sheetName, fileType) {
  return new Promise(async function(resolve, reject) {
    // get all businesses from the database
    let businessData = await get();
    // initialize the columns
    let worksheetColumn = [];
    // get the data of all columns in the business table
    let columnData = await database.setup.utility.getColumn("business");
    // construct the column array by giving each column an id
    columnData.forEach(function(item) {
      worksheetColumn.push({
        header: item.Field,
        id: item.Field
      })
    });
    // initialize the row array which will hold a row for each business
    let worksheetRow = [];
    // append an object with each business data as separate array item
    businessData.forEach(function(item) {
      worksheetRow.push(item)
    });
    // create the buffer of the table for the client side
    let buffer = await file.table.create("a sheetName", fileType, worksheetColumn, worksheetRow);
    resolve(buffer);
  })
}

export {get, getActive, getByMembership, toTable};
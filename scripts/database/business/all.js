// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const file = require("../../file");
const shared = require("../../shared");

// --------------------------------------------------
// get an array of all registered businesses
// usage: database.business.all.get();
// --------------------------------------------------
function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM business ORDER BY name ASC"
    }, function(error, results, fields) {
      if (error) {
        reject(error);
      } else {
        resolve(results);
      }
    })
  })
}

function getByMembership(membershipUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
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
// usage: database.business.all.toTable([sheetName], [fileType]);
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

module.exports = {
  get: get,
  getByMembership: getByMembership,
  toTable: toTable
}

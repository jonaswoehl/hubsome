const database = require("../../database");
const tables = require("./tables.js");
// const debug = require("../../shared/debug");

Object.keys(tables).forEach(async function(tableName) {
  // drop the current table
  await database.setup.drop.table(tableName);
  // recreate the current table (empty)
  await database.setup.create.table(tableName);
  // if the table has default entries for development they are inserted
  if (tables[tableName].defaultInsertQuery) {
      console.log("has an insert query: " + tableName);
      await database.setup.create.defaultInsert(tableName);
  };
})

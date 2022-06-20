import * as setup from "./index.js";
import * as tables from "./tables.js";

Object.keys(tables).forEach(async function(tableName) {
  // drop the current table
  await setup.drop.table(tableName);
  // recreate the current table (empty)
  await setup.create.table(tableName);
  // if the table has default entries for development they are inserted
  if (tables[tableName].defaultInsertQuery) {
      console.log("has an insert query: " + tableName);
      await setup.create.defaultInsert(tableName);
  };
})

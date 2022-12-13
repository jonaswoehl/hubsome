import {create} from "./index.js";
const setup = {
  create: create
}
import tables from "./tables.js";

Object.keys(tables).forEach(async function(tableName) {
  try {
    // drop the current table
    await setup.drop.table(tableName);
  } catch(error) {
    console.log(`error dropping table ${tableName}: ${error}`)
  }
  // recreate the current table (empty)
  await setup.create.table(tableName);
  // if the table has default entries for development they are inserted
  if (tables[tableName].defaultInsertQuery) {
      console.log("has an insert query: " + tableName);
      await setup.create.defaultInsert(tableName);
  };
})

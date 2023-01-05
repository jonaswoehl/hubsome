import * as setup from "./index.js";
import * as config from "../../../config.js";
import tables from "./tables.js";

// create the database if it does not exist yet
await setup.create.schema(config.database.connection.database);
for (const tableName in tables) {
    try {        
        // drop the current table
        await setup.drop.table(tableName);
    } catch(error) {
        console.log(`[scripts/database/setup/recreate] error dropping table ${tableName}: ${error}`)
    }
    // recreate the current table (empty)
    await setup.create.table(tableName);
    // if the table has default entries for development they are inserted
    if ("defaultInsertQuery" in tables[tableName]) {
        await setup.create.defaultInsert(tableName);
    };
}

import initialize from "@src/scripts/database/setup/initialize.js";
import database from "@src/scripts/database/index.js";
import type { DatabaseCoreTableDefinitionList } from "@src/types/index.js";

await initialize(database as unknown as DatabaseCoreTableDefinitionList, {
    internal: true
});
console.log("database sanitized succesfully");
process.exit(0);
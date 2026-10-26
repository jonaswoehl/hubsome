import initialize from "@src/scripts/database/setup/initialize.js";
import database from "@src/scripts/database/index.js";
import type { DatabaseCoreTableDefinitionList } from "@src/types/index.js";

/**
 * a dry run of `database:sanitize` - logs what it would change, and changes nothing itself
 */
await initialize(database as unknown as DatabaseCoreTableDefinitionList, {
    simulate: true,
    internal: true
});
console.log("database check done - nothing was changed, `database:sanitize` applies the changes listed above");
process.exit(0);

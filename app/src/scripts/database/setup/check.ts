import initialize from "@src/scripts/database/setup/initialize.js";
import database from "@src/scripts/database/index.js";
import type { DatabaseCoreTableDefinitionList } from "@src/types/index.js";

await initialize(database as unknown as DatabaseCoreTableDefinitionList, {
    internal: true
});

await initialize(database as unknown as DatabaseCoreTableDefinitionList, {
    simulate: true,
    internal: true
});
console.log("database check done");

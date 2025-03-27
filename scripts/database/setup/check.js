import initialize from "./initialize.js";
import * as tables from "../index.js";

await initialize(tables, {
    simulate: true,
    internal: true
});
console.log("database check done");

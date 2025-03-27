import initialize from "./initialize.js";
import * as tables from "../index.js";

await initialize(tables, {
    internal: true
});
console.log("database sanitized succesfully");

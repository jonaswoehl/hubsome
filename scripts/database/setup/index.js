const connection = require("./connection.js");
const create = require("./create.js");
const drop = require("./drop.js");
const tables = require("./tables.js");
const utility = require("./utility.js");

module.exports = {
  connection: connection,
  create: create,
  drop: drop,
  tables: tables,
  utility: utility
}

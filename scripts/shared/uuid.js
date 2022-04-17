/*
Generates a random UUID
Usage:
  var uuid = require("./scripts/shared/uuid.js");
  uuid.create();
*/
const crypto = require("crypto");

function create() {
  let uuid = crypto.randomUUID();
  return uuid;
}

/*
Make the methods available for requiring
*/

module.exports = {
  create: create
}

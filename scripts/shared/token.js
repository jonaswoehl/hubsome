/*
Generates a token with a provided length
The actual length will always be twice as long as the input due to the conversion to hex
Usage:
  var token = require("./scripts/shared").token;
  token.create(64);
*/
const crypto = require("crypto");

function create(length) {
  // the token needs to be converted to hex to be readable appropriately
  let token = crypto.randomBytes(length).toString("hex");
  return token;
};

/*
Make the methods available for requiring
*/

module.exports = {
  create: create
};

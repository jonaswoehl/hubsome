import crypto from "crypto";

function create(length) {
  // the token needs to be converted to hex to be readable appropriately
  let token = crypto.randomBytes(length).toString("hex");
  return token;
};

/*
Make the methods available for requiring
*/

export {create as create};
import crypto from "crypto";

function create() {
  let uuid = crypto.randomUUID();
  return uuid;
}

/*
Make the methods available for requiring
*/

export {create as create};

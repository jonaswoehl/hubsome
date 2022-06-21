/*
built in modules
*/
import path from "path";
import url from "node:url";
/*
custom modules
*/
import * as config from "../../config.js";

// returns the signin url for the user mail
function create(token) {
  // members are signed in into the frontend
  return new URL("/signin/" + token, config.app.url);
};

export {create};

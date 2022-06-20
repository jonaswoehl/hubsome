/*
built in modules
*/
import path from "path";
import url from "url";
/*
custom modules
*/
import * as config from "../../config.js";

// returns the signin url for the user mail
function create(token) {
  // members are signed in into the frontend
  return url.resolve(config.app.url, "signin/" + token);
};

export {create};

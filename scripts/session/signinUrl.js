/*
built in modules
*/
const path = require("path");
const url = require("url");
/*
custom modules
*/
const config = require("../../config.js");
const shared = require("../shared");

// returns the signin url for the user mail
function create(target, token) {
  // members are signed in into the frontend
  return url.resolve(config.app.url, "signin/" + token);
};

module.exports = {
  create: create
}

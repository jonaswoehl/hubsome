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
  switch(target) {
    case "member":
      // members are signed in into the frontend
      return url.resolve(config.app.url, "signin/frontend?token=" + token);
    case "user":
      // users are signed in into the backend
      return url.resolve(config.app.url, "signin/backend?token=" + token);
  }
};

module.exports = {
  create: create
}

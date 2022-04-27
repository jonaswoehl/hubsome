// --------------------------------------------------
// creates an html element with an avatar of a given user name
// usage:
//  {{{avatar [first string] [second string]}}}
// --------------------------------------------------
const database = require("../database");
const file = require("../file");
const shared = require("../shared");
const svg = require("./svg");
const fs = require("fs");
const handlebars = require("express-handlebars").create().handlebars;

module.exports = function(options) {
  let session = options.data.root.session;
  let data;
  if (options.data) {
    data = handlebars.createFrame(options.data);
  }
  data.test = "hallo";
  return options.fn(this, {
    data: data
  })
}

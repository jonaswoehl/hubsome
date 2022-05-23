const express = require("express");
var app = express.Router();
const fs = require("fs");
const path = require("path");
const expressHandlebars = require("express-handlebars");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const config = require("../../config.js");
const file = require("../../scripts/file");
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");
const engine = require("../../scripts/engine");
let themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme");
let themeViewsDirectory = path.join(themeDirectory, "views");
let themeLayoutsDirectory = path.join(themeViewsDirectory, "layouts");
/*
handling of requests via https://partner.elaskon.de/dashboard
*/
app.get("/:slug", async function(req, res) {
  let slug = req.params.slug;
  let tagData = await database.tag.data.getBySlug(slug);
  let postAll = await database.postHasResource.tag.getPost(tagData.uuid);
  tagData.post = [];
  if (postAll.length > 0) {
    res.locals.member.post.map(function(postItem) {
      if (postAll.some(function(postAllItem) {
        return postAllItem.uuid == postItem.uuid
      })) {
        tagData.post.push(postItem)
      }
    })
  }

  let context = {
    tag: tagData
  }
  if (fs.existsSync(path.join(themeViewsDirectory, "tag.hbs"))) {
    res.render("tag", context)
  } else {
    // render the dashboard
    res.render("default", context);
  }
})

module.exports = app;

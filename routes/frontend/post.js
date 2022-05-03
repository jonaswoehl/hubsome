const express = require("express");
var app = express.Router();
const fs = require("fs");
const path = require("path");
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
  try {
    let postData = await database.post.data.getBySlug(slug);
    // compile the html from the database with the globally accessible context
    postData.content = engine.frontend.handlebars.compile(postData.html)(req.app.locals.context)
    if (postData) {
      let context = {
        helpers: {
          post: function(options) {
            return options.fn(postData)
          }
        }
      }
      if (fs.existsSync(path.join(themeViewsDirectory, "post.hbs"))) {
        res.render("post", context)
      } else {
        // render the dashboard
        res.render("default", context);
      }
    } else {
      throw new shared.error.Create(404)
    }
  } catch(error) {
    if (fs.existsSync(path.join(themeViewsDirectory, "error.hbs")) == true) {
      res.render("error", {
        slug: slug,
        error: error
      })
    } else {
      res.render("default", {
        slug: slug,
        content: error,
      })
    }
  }
})

module.exports = app;

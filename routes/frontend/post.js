import express from "express";
const router = express.Router();
import fs from "fs";
import path from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as config from "../../config.js";
import * as file from "../../scripts/file/index.js";
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as engine from "../../scripts/engine/index.js";
import * as route from "../../scripts/route/index.js";

let themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme");
let themeViewsDirectory = path.join(themeDirectory, "views");
let themeLayoutsDirectory = path.join(themeViewsDirectory, "layouts");

/*
handling of requests via https://partner.elaskon.de/dashboard
*/
router.get("/:slug", async function(req, res) {
  let slug = req.params.slug;
  try {
    let postData = await database.post.data.getBySlug(slug);
    // compile the html from the database with the globally accessible context
    postData.content = engine.frontend().handlebars.compile(postData.html)(req.app.locals.context)
    if (postData) {
      let context = {
        helpers: {
          post: function(options) {
            return options.fn(postData)
          }
        }
      }
      res.locals.inject.header += route.inject.getSiteHeader(postData);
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

export default router;

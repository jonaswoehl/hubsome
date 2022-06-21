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
let themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme");
let themeViewsDirectory = path.join(themeDirectory, "views");
let themeLayoutsDirectory = path.join(themeViewsDirectory, "layouts");
/*
handling of requests via https://partner.elaskon.de/dashboard
*/
router.get("/:slug", async function(req, res) {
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

export default router;
import express from "express";
const router = express.Router();
import fs from "fs";
import path from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as core from "../../scripts/core/index.js";
const themeActive = core.cache.theme.get("data");
const themeViewsDirectory = path.join(themeActive.file.path_absolute, "views");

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
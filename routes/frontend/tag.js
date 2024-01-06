import express from "express";
const router = express.Router();
import fs from "fs";
import path from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as core from "../../scripts/core/index.js";

router.get("/:slug", async function(req, res) {
  const cacheThemeView = core.cache.theme.get("view");
  const slug = req.params.slug;
  const tagData = await database.tag.data.getBySlug(slug);
  const postAll = await database.post_has_resource.tag.getPost(tagData.uuid);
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
  if (cacheThemeView.includes("tag")) {
    res.render("tag", context)
  } else {
    // render the dashboard
    res.render("default", context);
  }
})

export default router;
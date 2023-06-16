// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";

router.get("/", async function(req, res) {
  // retreive the required information from the database
  let postData = await database.post.all.get();
  let linkRoot = await database.setting.core.link.getRoot();
  // render the site
  res.render("site/post/index", {
    title: [{
      name: "Beitrag",
      link: "/backend/post"
    }],
    post: {
      data: postData
    },
    link: {
      root: linkRoot
    }
  })
})

router.get("/:uuid/edit", async function(req, res) {
  const postUuid = req.params.uuid;
  // retreive the required information from the database
  // render the site
  res.render("site/post/edit", {
    title: [{
      name: "Beitrag",
      link: "/backend/post"
    }, {
      name: "Bearbeiten",
      link: "/backend/post"
    }],
    post: {
      data: await database.post.data.get(postUuid),
      membership: await database.postHasResource.membership.getMembership(postUuid),
      tag: await database.postHasResource.tag.getTag(postUuid),
      author: await database.postHasResource.user.getAuthor(postUuid)
    },
    membership: await database.membership.all.get(),
    tag: await database.tag.all.get(),
    user: await database.user.all.get()
  })
})

export default router;

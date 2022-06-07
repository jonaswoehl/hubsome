// --------------------------------------------------
// built in modules
// --------------------------------------------------
const express = require("express");
var app = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");

app.get("/", async function(req, res) {
  // retreive the required information from the database
  let postData = await database.post.all.get();
  let linkRoot = await database.setting.core.link.getRoot();
  // render the site
  res.render("backend/post/index", {
    title: [{
      name: "Beitrag",
      link: "/backend/post"
    }, {
      name: "Übersicht",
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

app.get("/:uuid/edit", async function(req, res) {
  let postUuid = req.params.uuid;
  // retreive the required information from the database
  let postData = await database.post.data.get(postUuid);
  let membershipData = await database.membership.all.get();
  let userData = await database.user.all.get();
  let tagData = await database.tag.all.get();
  let postMembership = await database.postHasResource.membership.getMembership(postUuid);
  let postTag = await database.postHasResource.tag.getTag(postUuid);
  let postUser = await database.postHasResource.user.getUser(postUuid);
  // render the site
  res.render("backend/post/edit", {
    title: [{
      name: "Beitrag",
      link: "/backend/post"
    }, {
      name: "Bearbeiten",
      link: "/backend/post"
    }],
    post: {
      data: postData,
      membership: postMembership,
      tag: postTag,
      user: postUser
    },
    membership: membershipData,
    tag: tagData,
    user: userData
  })
})

module.exports = app;

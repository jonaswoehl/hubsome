const express = require("express");
var app = express.Router();
const path = require("path");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");

app.get("/:type?", async function(req, res) {
  let articleAll;
  if (req.params.type) {
    articleAll = await database.article.all.getByType(req.params.type)
  } else {
    articleAll = await database.article.all.get();
  }
  res.render("backend/article/index", {
    title: [{
      name: "Artikel",
      link: "/backend/article/" + req.params.type
    }, {
      name: req.params.type,
      link: "/backend/article/" + req.params.type
    }],
    type: req.params.type,
    article: articleAll
  })
})

app.get("/:uuid/edit", async function(req, res) {
  // get the requested uuid
  let uuid = req.params.uuid;
  // get the data of the requested article
  let articleData = await database.article.data.get(uuid);
  // get generic data for selection
  let membershipData = await database.membership.all.get();
  let tagInternalData = await database.tag.all.getInternal();
  let tagExternalData = await database.tag.all.getExternal();
  // extend the articleData object with its linked data
  articleData.membership = await database.articleHasResource.membership.getMembership(uuid);
  articleData.article = await database.articleHasResource.article.getArticle(uuid);
  articleData.parent = await database.articleHasResource.article.getArticleParent(uuid);
  let articleTagData = await database.articleHasResource.tag.getTag(uuid);
  articleData.tag = {
    internal: [],
    external: []
  }
  // split the tags into external and internal ones for proper displaying and multi select options
  articleTagData.forEach(function(item) {
    if (item.internal == true) {
      articleData.tag.internal.push(item)
    } else {
      articleData.tag.external.push(item)
    }
  })
  let articleAllData = await database.article.all.getByType(articleData.type);
  // remove the article to be edited from the list of possible versions of it
  if (articleAllData.length > 0) {
    // find the index of the article to be edited by its uuid
    let index = articleAllData.findIndex(function(item) {
      return item.uuid = req.params.uuid
    })
    // remove the found index from the array
    articleAllData.splice(index, 1)
  }
  res.render("backend/article/edit", {
    title: [{
      name: "Artikel",
      link: "/backend/article/"
    }, {
      name: "Bearbeiten",
      link: "/backend/article/" + uuid + "/edit"
    }],
    article: articleData,
    articleAll: articleAllData,
    membership: membershipData,
    tag: {
      internal: tagInternalData,
      external: tagExternalData
    }
  })
})


module.exports = app;

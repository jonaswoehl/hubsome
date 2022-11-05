import express from "express";
const router = express.Router();
import path from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as file from "../../scripts/file/index.js";
import * as route from "../../scripts/route/index.js";

router.get("/:type?", async function(req, res) {
  let articleAll;
  let pagination;
  const queryLimit = "limit" in req.query ? parseInt(req.query.limit) : 25;
  const queryOrderBy = "order_by" in req.query ? req.query.order_by : "name";
  const queryPage = "page" in req.query ? parseInt(req.query.page) : 1;
  const queryOffset = queryPage * queryLimit;
  if (req.params.type) {
    articleAll = await database.article.all.getByType(req.params.type);
  } else {
    articleAll = await database.article.all.get();
  }
  if (articleAll !== null) {
    await Promise.all(articleAll.map(async function(articleItem) {
      await database.article.shared.extend(articleItem);
    }))
  }
  pagination = new route.pagination.ResourcePagination(articleAll, queryLimit, queryPage, queryOrderBy);
  route.pagination.orderAlphabetically(articleAll, "name");
  articleAll = route.pagination.trimArray(articleAll, queryLimit, queryOffset);
  res.render("site/article/index", {
    title: [{
      name: "Artikel",
      link: "/backend/article/" + req.params.type
    }, {
      name: req.params.type,
      link: "/backend/article/" + req.params.type
    }],
    type: req.params.type,
    article: articleAll,
    pagination: pagination
  })
})

router.get("/:uuid/edit", async function(req, res) {
  // get the requested uuid
  const uuid = req.params.uuid;
  // get the data of the requested article
  const articleData = await database.article.data.get(uuid);
  // get generic data for selection
  const membershipData = await database.membership.all.get();
  const tagInternalData = await database.tag.all.getInternal();
  const tagExternalData = await database.tag.all.getExternal();
  // extend the articleData object with its linked data
  articleData.membership = await database.articleHasResource.membership.getMembership(uuid);
  articleData.article = await database.articleHasResource.article.getArticleChildren(uuid);
  articleData.parent = await database.articleHasResource.article.getArticleParent(uuid);
  const articleTagData = await database.articleHasResource.tag.getTag(uuid);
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
  const articleAllData = await database.article.all.getByType(articleData.type);
  await Promise.all(articleAllData.map(async function(articleItem) {
    await database.article.shared.extend(articleItem)
  }))
  // ----------
  // files
  // ----------
  // default path if none was provided as url query
  let pathName;
  if (req.query.path) {
    // get the path from the url query
    pathName = req.query.path
  } else {
    pathName = "/"
  }
  const mediaPath = file.utility.createMediaPathRelative("article", uuid, "custom") + (pathName == "/" ? "" : pathName);
  const pathData = await database.file.all.getByPath(mediaPath);
  // remove the article to be edited from the list of possible versions of it
  if (articleAllData.length > 0) {
    // find the index of the article to be edited by its uuid
    let index = articleAllData.findIndex(function(item) {
      return item.uuid = req.params.uuid
    })
    // remove the found index from the array
    articleAllData.splice(index, 1)
  }
  // evaluate which names to display
  if (articleData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    articleData.created_by = await database.user.data.get(articleData.created_by);
  } else {
    // display an information that the dataset was created on database creation
    articleData.created_by = {
      placeholder: "Setup-Prozess"
    };
  }
  if (articleData.updated_by !== null) {
    // check if the advisor was created on the database setup
    articleData.updated_by = await database.user.data.get(articleData.updated_by);
  }
  res.render("site/article/edit", {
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
    },
    file: {
      path: {
        data: pathData
      },
      view: {
        hidden: {
          size: true,
          sidebar: true,
          updated_at: true
        }
      }
    },
    path: pathName
  })
})


export default router;

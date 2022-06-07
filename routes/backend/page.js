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
const file = require("../../scripts/file");

app.get("/", async function(req, res) {
  // retreive the required information from the database
  let pageData = await database.page.all.get();
  let tagInternal = await database.tag.all.getInternal();
  let collectionAll = await database.setting.core.link.getCollectionAll();
  let collection = [];
  pageData.forEach(function(page) {
    // reconstruct the collection slug (only works for onedimensional collections)
    let regexReplace = new RegExp("\/|" + page.slug, "g");
    let collectionSlug = page.url.replace(regexReplace, "");
    // ----------
    // sort the pages by collection
    // ----------
    // check if the collection is already present in the collection array
    if (collection.some(function(item) {
      return item.collection == collectionSlug
    })) {
      // get the index of the collection inside the collection array
      let index = collection.findIndex(function(test) {
        return test.collection == collectionSlug
      });
      // add the current page item to the proper collection inside the array
      collection[index].page.push(page)
    } else {
      // if the collection is not yet in the collection array, create it
      collection.push({
        collection: collectionSlug,
        page: [page]
      })
    }
  })
  // sort the collections array alphabetically by the collection name
  collection.sort(function(a, b) {
    return a.collection.localeCompare(b.collection)
  })
  let linkRoot = await database.setting.core.link.getRoot();
  // render the site
  res.render("backend/page/index", {
    title: [{
      name: "Seite",
      link: "/backend/page"
    }, {
      name: "Übersicht",
      link: "/backend/page"
    }],
    collection: collection,
    page: {
      data: pageData
    },
    link: {
      root: linkRoot
    }
  })
})

app.get("/:uuid/edit", async function(req, res) {
  let pageUuid = req.params.uuid;
  // retreive the required information from the database
  let pageData = await database.page.data.get(pageUuid);
  let membershipData = await database.membership.all.get();
  let pageMembership = await database.pageHasResource.membership.getMembership(pageUuid);
  let pageTag = await database.pageHasResource.tag.getTag(pageUuid);
  let tagData = await database.tag.all.getInternal();
  let pathData = await database.file.all.getByPath(file.utility.createMediaPathRelative("page", pageUuid, "custom"));
  // render the site
  res.render("backend/page/edit", {
    title: [{
      name: "Seite",
      link: "/backend/page"
    }, {
      name: "Bearbeiten",
      link: "/backend/page"
    }],
    page: {
      data: pageData,
      membership: pageMembership,
      tag: pageTag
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
    membership: membershipData,
    tag: tagData
  })
})

module.exports = app;

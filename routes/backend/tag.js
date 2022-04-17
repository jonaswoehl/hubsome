// --------------------------------------------------
// built in modules
// --------------------------------------------------
const express = require("express");
var app = express.Router();
const path = require("path");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const config = require(path.join(process.cwd(), "config.js"));
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");

app.get("/", async function(req, res) {
  let tagAll = await database.tag.all.get();
  shared.debug("tagAll", tagAll)
  let tagAllExtended = await extendTag();
  function extendTag() {
    return new Promise(async function(resolve, reject) {
      let resultArray = [];
      tagAll.forEach(async function(tagItem, index) {
        let tagPostCount = await database.tag.data.getPostCount(tagItem.uuid);
        tagItem.postCount = tagPostCount;
        // push the modified object to the array
        resultArray.push(tagItem);
        // resolve if all items where processed
        if (index == tagAll.length - 1) {
          resolve(resultArray)
        }
      })
    })
  }
  res.render("backend/tag/list", {
    layout: "backend",
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Tag",
      link: "/backend/tag"
    }, {
      name: "Übersicht",
      link: "/backend/tag"
    }],
    tag: {
      data: tagAllExtended
    }
  })
})

app.get("/add", async function(req, res) {
  let tagAll = await database.tag.all.get();
  let tagAllExtended = await extendTag();
  function extendTag() {
    return new Promise(async function(resolve, reject) {
      let resultArray = [];
      tagAll.forEach(async function(tagItem, index) {
        let tagPostCount = await database.tag.data.getPostCount(tagItem.uuid);
        tagItem.postCount = tagPostCount;
        // push the modified object to the array
        resultArray.push(tagItem);
        // resolve if all items where processed
        if (index == tagAll.length - 1) {
          resolve(resultArray)
        }
      })
    })
  }
  res.render("backend/tag/add", {
    layout: "backend",
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Tag",
      link: "/backend/tag"
    }, {
      name: "Hinzufügen",
      link: "/backend/tag/add"
    }],
    tag: {
      data: tagAllExtended
    }
  })
})

app.get("/edit", async function(req, res) {
  // get the uuid from the query paramter in the request url
  let tagUuid = req.query.uuid;
  // retreive the necessary data from the database
  let tagData = await database.tag.data.get(tagUuid);
  let tagPostAll = await database.postHasResource.tag.getPost(tagUuid);
  let tagPost = await getResource(tagPostAll, "post");
  function getResource(tagResourceAll, resourceGroup) {
    return new Promise(function(resolve, reject) {
      if (tagResourceAll.length > 0) {
        let resultArray = [];
        tagResourceAll.forEach(async function(tagResourceItem, index) {
          let resourceData = await database[resourceGroup].data.get(tagResourceItem[resourceGroup + "_uuid"]);
          resultArray.push(resourceData);
          if (index == tagResourceAll.length - 1) {
            resolve(resultArray);
          }
        })
      } else {
        resolve(null)
      }
    })
  }
  // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
  let createdBy;
  let updatedBy;
  if (tagData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    createdBy = await database.user.data.get(tagData.created_by);
  } else {
    // set the variable type as object
    createdBy = new Object();
    // display an information that the dataset was created on database creation
    createdBy.placeholder = "Setup-Prozess"
  }
  if (tagData.updated_by !== null) {
    // check if the advisor was created on the database setup
    updatedBy = await database.user.data.get(tagData.updated_by);
  }
  res.render("backend/tag/edit", {
    layout: "backend",
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Tag",
      link: "/backend/tag"
    }, {
      name: "Bearbeiten",
      link: "/backend/tag"
    }],
    tag: {
      created_by: createdBy,
      data: tagData,
      post: tagPost,
      updated_by: updatedBy
    }
  })
})

module.exports = app;

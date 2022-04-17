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

app.get("/", function(req, res) {
  // render the site
  res.render("backend/setting/list", {
    layout: "backend",
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }],
  })
})

app.get("/core", async function(req, res) {
  let businessData = await database.business.all.get();
  let tagInternalData = await database.tag.all.getInternal();
  let countryData = await database.country.all.get();
  let imageSize = await database.setting.core.image.getSize();
  // language data
  let languageAvailable = await database.setting.core.language.getAvailable();
  // link data
  let linkRoot = await database.setting.core.link.getRoot();
  let collectionAll = await database.setting.core.link.getCollectionAll();
  let collectionAllExtended = await extendCollectionAll(collectionAll);
  function extendCollectionAll(collectionAll) {
    return new Promise(function(resolve, reject) {
      if (collectionAll.length > 0) {
        let resultArray = [];
        collectionAll.forEach(async function(collectionItem, collectionItemIndex) {
          collectionItem.tag = await database.tag.data.get(collectionItem.tag_uuid);
          resultArray.push(collectionItem);
          if (collectionItemIndex == collectionAll.length - 1) {
            resolve(resultArray)
          }
        })
      } else {
        resolve(collectionAll)
      }
    })
  }
  shared.debug("collectionAllExtended", collectionAllExtended)
  res.render("backend/setting/core", {
    layout: "backend",
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Core",
      link: "/backend/setting/core"
    }],
    business: businessData,
    country: countryData,
    image: {
      size: imageSize
    },
    language: {
      available: languageAvailable
    },
    link: {
      root: linkRoot,
      collection: collectionAllExtended
    },
    brand: {
      business: req.session.core.brand.business,
    },
    tag_internal: tagInternalData
  })
})

app.get("/theme", async function(req, res) {
  res.render("backend/setting/theme", {
    layout: "backend",
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Theme",
      link: "/backend/setting/theme"
    }],
  })
})

module.exports = app;

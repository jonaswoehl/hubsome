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
  let emailData = await database.setting.core.email.get();
  // language data
  let languageAvailable = await database.setting.core.language.getAvailable();
  // link data
  let linkRoot = await database.setting.core.link.getRoot();
  let collectionAll = await database.setting.core.link.getCollectionAll();
  let collectionAllExtended = await extendCollectionAll(collectionAll);
  function extendCollectionAll(collectionAll) {
    return new Promise(async function(resolve, reject) {
      if (collectionAll.length > 0) {
        let resultArray = [];
        await Promise.all(collectionAll.map(async function(collectionItem, collectionItemIndex) {
          collectionItem.tag = await database.tag.data.get(collectionItem.tag_uuid);
          resultArray.push(collectionItem);
        }))
        resolve(resultArray)
      } else {
        resolve(collectionAll)
      }
    })
  }
  res.render("backend/setting/core", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Core",
      link: "/backend/setting/core"
    }],
    business: businessData,
    country: countryData,
    email: emailData,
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
      business: res.locals.core.brand.business,
    },
    tag_internal: tagInternalData
  })
})

app.get("/theme", async function(req, res) {
  let themeConfigInformation = await database.setting.theme.config.getInformation();
  let themeConfigSettingCustom = await database.setting.theme.config.getSettingCustom();
  res.render("backend/setting/theme", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Theme",
      link: "/backend/setting/theme"
    }],
    theme: {
      config: {
        information: themeConfigInformation,
        setting: {
          custom: themeConfigSettingCustom
        }
      }
    }
  })
})

app.get("/article", async function(req, res) {
  let tagInternalData = await database.tag.all.getInternal();
  res.render("backend/setting/article", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Artikel",
      link: "/backend/setting/article"
    }],
    tag: {
      internal: tagInternalData
    }
  })
})

app.get("/email", async function(req, res) {
  res.render("backend/setting/email", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "E-Mail",
      link: "/backend/setting/email"
    }]
  })
})

module.exports = app;

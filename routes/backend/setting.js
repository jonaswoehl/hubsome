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

router.get("/", function(req, res) {
  // render the site
  res.render("site/setting/list", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }],
  })
})

router.get("/core", async function(req, res) {
  let businessData = await database.business.all.get();
  let tagInternalData = await database.tag.all.getInternal();
  let countryData = await database.country.all.get();
  let imageSize = await database.setting.core.image.getSize();
  let mailboxData = await database.mailbox.all.get();
  // language data
  let languageAvailable = await database.setting.core.language.getAvailable();
  // link data
  let linkRoot = await database.setting.core.link.getRoot();
  let collectionAll = await database.setting.core.link.getCollectionAll();
  let collectionAllExtended = await extendCollectionAll(collectionAll);
  // social data
  let socialData = await database.setting.core.social.get();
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
  let articleGroup = await database.setting.core.article.getGroupAll();
  if (articleGroup.length > 0) {
    await Promise.all(articleGroup.map(async function(item) {
      item.tag = await database.tag.data.get(item.tag_uuid)
    }))
  }
  let property = await database.setting.core.property.get();
  res.render("site/setting/core", {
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
    mailbox: mailboxData,
    brand: {
      business: res.locals.core.brand.business,
    },
    article: {
      group: articleGroup
    },
    property: property,
    property_type: database.setting.core.property.type,
    social: socialData,
    tag_internal: tagInternalData,
  })
})

router.get("/theme", async function(req, res) {
  let themeActiveData = await database.theme.data.getActive();
  res.render("site/setting/theme", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Theme",
      link: "/backend/setting/theme"
    }],
    theme: {
      active: themeActiveData
    }
  })
})

router.get("/article", async function(req, res) {
  let tagInternalData = await database.tag.all.getInternal();
  res.render("site/setting/article", {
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

router.get("/email/template", async function(req, res) {
  res.render("site/email/template", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "E-Mail",
      link: "/backend/setting/email"
    }, {
      name: "Vorlage",
      link: "/backend/setting/email/template"
    }]
  })
})

export default router;

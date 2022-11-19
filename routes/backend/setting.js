// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
import os from "os";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as core from "../../scripts/core/index.js";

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
  const businessData = await database.business.all.get();
  await Promise.all(businessData.map(async function(businessItem) {
    await database.business.shared.extendResource(businessItem)
  }))
  const tagInternalData = await database.tag.all.getInternal();
  const countryData = await database.country.all.get();
  const imageSize = await database.setting.core.image.getSize();
  const mailboxData = await database.mailbox.all.get();
  // language data
  const languageAvailable = await database.setting.core.language.getAvailable();
  // link data
  const linkRoot = await database.setting.core.link.getRoot();
  const collectionAll = await database.setting.core.link.getCollectionAll();
  const collectionAllExtended = await extendCollectionAll(collectionAll);
  // social data
  const socialData = await database.setting.core.social.get();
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

router.get("/system", async function(req, res) {
  const storage = {
    file: {
      name: "Dateisystem",
      item: {},
      total: {
        size: 0,
        amount: 0,
        quota: 0
      }
    },
    table: {
      name: "Datenbank",
      item: {},
      total: {
        size: 0,
        amount: 0,
        quota: 0        
      }
    },
    total: {
      size: 0,
      amount: 0
    }
  };
  class StorageItemInit {
      constructor(name) {
          this.name = name;
          this.size = 0;
          this.amount = 0;
          this.quota = {
            relative: 0,
            total: 0
          };
      }
  }
  // ----------
  // tables
  // ----------
  const tableSizeAll = await database.setup.utility.getTableAllSize();
  tableSizeAll.forEach(function(tableItem) {
    storage.table.item[tableItem.name] = new StorageItemInit(tableItem.name);
    storage.table.item[tableItem.name].size = tableItem.size;
    storage.table.item[tableItem.name].amount = tableItem.amount;
    storage.table.total.size += tableItem.size;
    storage.total.size += tableItem.size;
    storage.table.total.amount += tableItem.amount;
    storage.total.amount += tableItem.amount;
  })
  // ----------
  // files
  // ----------
  const fileAll = await database.file.all.get();
  if (fileAll !== null) {
    fileAll.forEach(function(fileItem) {
        if (fileItem.kind in storage.file.item === false) {
            storage.file.item[fileItem.kind] = new StorageItemInit(fileItem.kind)
        }
        storage.file.item[fileItem.kind].size += fileItem.size;
        storage.file.total.size += fileItem.size;
        storage.total.size += fileItem.size;
        storage.file.item[fileItem.kind].amount++;
        storage.file.total.amount++;
        storage.total.amount++;
    })    
  }
  // --------------------
  // system
  // --------------------
  const systemMemoryTotal = os.totalmem();
  const systemMemoryFree = os.freemem();
  const appMemmory = process.memoryUsage();
  // caches
  const cacheFrontendStat = core.cache.cacheFrontend.getStats();
  const cacheCoreStat = core.cache.cacheCore.getStats();
  const systemMemory = process.memoryUsage();
  class CacheStatInit {
    constructor(cacheItem) {
      this.amount = cacheItem.keys;
      this.total = {
        absolute: cacheItem.vsize,
        relative: cacheItem.vsize / appMemmory.rss * 100
      }
    }
  }
  const systemData = {
    platform: os.platform(),
    memory:{
      free: {
        absolute: systemMemoryFree,
        relative: systemMemoryFree / systemMemoryTotal * 100
      },
      total: systemMemoryTotal,
      used: {
        absolute: systemMemoryTotal - systemMemoryFree,
        relative: (systemMemoryTotal - systemMemoryFree) / systemMemoryTotal * 100
      },
      app: {
        cache: {
          frontend: new CacheStatInit(cacheFrontendStat),
          core: new CacheStatInit(cacheCoreStat)
        },
        absolute: appMemmory.rss,
        relative: appMemmory.rss / (systemMemoryTotal - systemMemoryFree) * 100
      }
    },
    type: os.type(),
    architecture: os.arch(),
    cpu: os.cpus()
  }
  // calculate the absolute and relative quotas
  calculateQuota("file");
  calculateQuota("table");
  res.render("site/setting/system", {
    title: [{
      name: "Einstellungen",
      link: "/backend/setting"
    }, {
      name: "Systeminformationen",
      link: "/backend/setting/system"
    }],
    storage: storage,
    system: systemData
  })

  /**
   * 
   * @param {String} type e.g. "file" or "table"
   */
   function calculateQuota(type) {
    for (let key in storage[type].item) {
      storage[type].item[key].quota.relative = storage[type].item[key].size / storage[type].total.size * 100;
      storage[type].item[key].quota.total = storage[type].item[key].size / storage[type].size * 100;
    }
    storage[type].total.quota = storage[type].total.size / storage.total.size * 100;
  }
})

export default router;

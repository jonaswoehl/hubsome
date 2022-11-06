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
  const navigationFrontendAll = await database.navigation.all.getByResourceGroup("frontend");
  await Promise.all(navigationFrontendAll.map(async function(navigationItem) {
    await database.navigation.shared.extendNavigaion(navigationItem)
  }))
  res.render("site/navigation/index", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Navigation",
      link: "/backend/navigation"
    }],
    navigation: {
      data: navigationFrontendAll
    }
  })
})

router.get("/:uuid/edit", async function(req, res) {
  const uuid = req.params.uuid;
  const pageData = await database.page.all.get();
  await Promise.all(pageData.map(async function(pageItem) {
    await database.page.shared.extend(pageItem, "de")
  }))
  const navigationData = await database.navigation.data.get(uuid);
  // render the site
  res.render("site/navigation/edit", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Navigation",
      link: "/backend/navigation"
    }, {
      name: "Bearbeiten",
      link: "/backend/navigation"
    }],
    navigation: {
      data: navigationData
    },
    page: pageData
  })
})

export default router;

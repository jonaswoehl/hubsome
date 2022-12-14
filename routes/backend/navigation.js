// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";

router.get("/", async function(req, res) {
  const navigationFrontendAll = await database.navigation.all.getByType("frontend");
  if (navigationFrontendAll !== null) {
    for (const navigationItem of navigationFrontendAll) {
      await database.navigation.shared.extend(navigationItem)
    }    
  }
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
  const pageAll = await database.page.all.get();
  if (pageAll !== null) {
    for (const pageItem of pageAll) {
      await database.page.shared.extend(pageItem)
    }    
  }
  const navigationData = await database.navigation.data.get(uuid);
  await database.navigation.shared.extend(navigationData);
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
    navigation: navigationData,
    page: pageAll
  })
})

export default router;

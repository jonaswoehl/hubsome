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
  let navigationFrontendAll = await database.navigation.all.getByResourceGroup("frontend");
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
  let uuid = req.params.uuid;
  let pageData = await database.page.all.get();
  let membershipData = await database.membership.all.get();
  let advisorData = await database.advisor.all.get();
  let navigationData = await database.navigation.data.get(uuid);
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
    advisor: advisorData,
    membership: membershipData,
    navigation: {
      data: navigationData
    },
    page: pageData
  })
})

export default router;

// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";

router.get("/", function(req, res) {
  res.render("site/division/index", {})
})

router.get("/edit", async function(req, res) {
  let divisionUuid = req.query.uuid;
  let divisionData = await database.division.data.get(divisionUuid);
  let divisionAdvisor = await database.division.data.getAdvisor(divisionUuid);
  // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
  let createdBy;
  let updatedBy;
  if (divisionData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    createdBy = await database.user.data.get(divisionData.created_by);
  } else {
    // set the variable type as object
    createdBy = new Object();
    // display an information that the dataset was created on database creation
    createdBy.placeholder = "Setup-Prozess"
  }
  if (divisionData.updated_by !== null) {
    // check if the advisor was created on the database setup
    updatedBy = await database.user.data.get(divisionData.updated_by);
  }
  res.render("site/division/edit", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: res.locals.terminology.resource.division,
      link: "/backend/division"
    }, {
      name: "Bearbeiten",
      link: "/backend/division"
    }],
    division: {
      advisor: divisionAdvisor,
      created_by: createdBy,
      data: divisionData,
      updated_by: updatedBy
    }
  })
})

export default router;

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
  res.render("site/membership/index", {})
})

router.get("/:uuid/edit", async function(req, res) {
  // get the uuid from the query paramter in the request url
  let membershipUuid = req.params.uuid;
  // retreive the necessary data from the database
  let membershipData = await database.membership.data.get(membershipUuid);
  let membershipBusiness = await database.membership.data.getBusiness(membershipUuid);
  // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
  let createdBy;
  let updatedBy;
  if (membershipData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    createdBy = await database.user.data.get(membershipData.created_by);
  } else {
    // set the variable type as object
    createdBy = new Object();
    // display an information that the dataset was created on database creation
    createdBy.placeholder = "Setup-Prozess"
  }
  if (membershipData.updated_by !== null) {
    // check if the advisor was created on the database setup
    updatedBy = await database.user.data.get(membershipData.updated_by);
  }
  res.render("site/membership/edit", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: res.locals.terminology.resource.membership,
      link: "/backend/membership"
    }, {
      name: "Bearbeiten",
      link: "/backend/membership"
    }],
    membership: {
      created_by: createdBy,
      business: membershipBusiness,
      data: membershipData,
      updated_by: updatedBy
    }
  })
})

export default router;

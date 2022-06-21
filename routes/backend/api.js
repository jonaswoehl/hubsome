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
  let apiData = await database.api.all.get();
  res.render("backend/api/index", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "API-Zugang",
      link: "/backend/api"
    }],
    api: {
      data: apiData
    }
  })
})

router.get("/add", async function(req, res) {
  res.render("backend/api/add", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "API-Zugang",
      link: "/backend/api"
    }, {
      name: "Hinzufügen",
      link: "/backend/api/add"
    }]
  })
})

router.get("/edit", async function(req, res) {
  let apiUuid = req.query.uuid;
  let apiData = await database.api.data.get(apiUuid);
  let apiToken = await database.token.data.get(apiData.token_uuid);
  let apiHistory = await database.history.data.getByResourceAndDate("api", apiUuid, "current_month", "day");
  let apiHistoryPrevious = await database.history.data.getByResourceAndDate("api", apiUuid, "previous_month", "day");
  // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
  let createdBy;
  let updatedBy;
  // evaluate which names to display
  if (apiData.created_by !== "setup") {
    // check if the advisor was created on the database setup
    createdBy = await database.user.data.get(apiData.created_by);
  } else {
    // set the variable type as object
    createdBy = {};
    // display an information that the dataset was created on database creation
    createdBy.placeholder = "Setup-Prozess"
  }
  if (apiData.updated_by !== null) {
    // check if the advisor was created on the database setup
    updatedBy = await database.user.data.get(apiData.updated_by);
  }
  res.render("backend/api/edit", {
    title: [{
      name: "API-Zugang",
      link: "/backend/api"
    }, {
      name: "Bearbeiten",
      link: "/backend/api/edit?uuid=" + apiUuid
    }],
    api: {
      data: apiData,
      history: {
        data: apiHistory,
        previous: apiHistoryPrevious
      },
      token: apiToken,
      created_by: createdBy,
      updated_by: updatedBy
    }
  })
})

export default router;

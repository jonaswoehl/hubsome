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

router.get("/", async function (req, res) {
    let apiData = await database.api.all.get();
    res.render("site/api/index", {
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

router.get("/:uuid/edit", async function (req, res) {
    const apiUuid = req.params.uuid;
    const apiData = await database.api.data.get(apiUuid);
    await database.api.shared.extend(apiData);
    const apiToken = await database.token.data.get(apiData.token_uuid);
    const apiEvent = await database.event.data.getByResourceAndDate("api", apiUuid, "current_month", "day");
    const apiEventPrevious = await database.event.data.getByResourceAndDate("api", apiUuid, "previous_month", "day");
    const articleAll = await database.article.all.get();
    // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
    let createdBy;
    let updatedBy;
    const property = await database.setup.utility.getPropertyAll();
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
    res.render("site/api/edit", {
        title: [{
            name: "API-Zugang",
            link: "/backend/api"
        }, {
            name: "Bearbeiten",
            link: "/backend/api/edit?uuid=" + apiUuid
        }],
        api: {
            data: apiData,
            event: {
                data: apiEvent,
                previous: apiEventPrevious
            },
            token: apiToken,
            created_by: createdBy,
            updated_by: updatedBy
        },
        article: articleAll,
        database: {
            property: property
        }
    })
})

export default router;

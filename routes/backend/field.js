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
    const fieldAll = await database.field.all.get();
    res.render("site/field/index", {
        title: [{
            name: "Feld",
            link: "/backend/field"
        }],
        field: fieldAll,
        resource: database.field.shared.resource,
        type: database.field.shared.type
    })
})

router.get("/:uuid/edit", async function(req, res) {
    const fieldData = await database.field.data.get(req.params.uuid);
    res.render("site/field/edit", {
        title: [{
            name: "Einstellung",
            link: "/backend/setting"
        }, {
            name: "Feld",
            link: "/backend/field"
        }, {
            name: "Bearbeiten",
            link: `/backend/field/${req.params.uuid}/edit`
        }],
        field: fieldData,
        resource: database.field.shared.resource,
        type: database.field.shared.type
    })
})

export default router;

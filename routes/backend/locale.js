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
    const localeAll = await database.locale.all.get();
    res.render("site/locale/index", {
        title: [{
            name: "Übersetzung",
            link: "/backend/locale"
        }],
        locale: localeAll
    })
})

router.get("/:language?/:resource?/:resource_uuid?/edit", async function(req, res) {
    const language = "language" in req.params ? req.params.language : null;
    const resource = "resource" in req.params ? req.params.resource : null;
    const resourceUuid = "resource_uuid" in req.params ? req.params.resource_uuid : null;
    const localeResourceAll = await database.locale.all.getByResource(resourceUuid, resource);
    res.render("site/locale/edit", {
        title: [{
            name: "Einstellung",
            link: "/backend/setting"
        }, {
            name: "Übersetzung",
            link: "/backend/locale"
        }],
        locale: localeResourceAll,
        language: language
    })
})

export default router;

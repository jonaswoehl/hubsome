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
    const scriptAll = await database.script.all.get();
    res.render("site/script/index", {
        title: [{
            name: "Scripts",
            link: "/backend/script"
        }],
        script: scriptAll
    })
})

router.get("/:uuid/edit", async function(req, res) {
    const scriptUuid = req.params.uuid;
    const scriptData = await database.script.data.get(scriptUuid);
    scriptData.cookie = await database.scriptHasResource.cookie.getCookie(scriptUuid);
    const cookieAll = await database.cookie.all.get();
    const userAll = await database.user.all.get();
    res.render("site/script/edit", {
        title: [{
            name: "Einstellung",
            link: "/backend/setting"
        }, {
            name: "Script",
            link: "/backend/script"
        }],
        script: scriptData,
        cookie: cookieAll,
        user: userAll
    })
})

export default router;

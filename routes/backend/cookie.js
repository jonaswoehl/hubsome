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
    const cookieAll = await database.cookie.all.get();
    res.render("site/cookie/index", {
        title: [{
            name: "Cookie",
            link: "/backend/cookie"
        }],
        cookie: cookieAll,
        type: database.cookie.shared.typeValid
    })
})

router.get("/:uuid/edit", async function(req, res) {
    const cookieUuid = req.params.uuid;
    const cookieData = await database.cookie.data.get(cookieUuid);
    if (cookieData.business_uuid !== null) {
        cookieData.business = await database.business.data.get(cookieData.business_uuid)
    }
    const businessAll = await database.business.all.get();
    await Promise.all(businessAll.map(async function(businessItem) {
        await database.business.shared.extendResource(businessItem)
    }))
    if (cookieData !== null) {
        if (cookieData.created_by !== "setup") {
            cookieData.created_by = await database.user.data.get(cookieData.created_by)
        }
        if (cookieData.updated_by !== null) {
            cookieData.updated_by = await database.user.data.get(cookieData.updated_by)
        }
    }
    res.render("site/cookie/edit", {
        title: [{
            name: "Einstellung",
            link: "/backend/setting"
        }, {
            name: "Cookie",
            link: "/backend/cookie"
        }, {
            name: "Bearbeiten",
            link: `/backend/cookie/${cookieUuid}/edit`
        }],
        cookie: cookieData,
        type: database.cookie.shared.typeValid,
        business: businessAll
    })
})

export default router;

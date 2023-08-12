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
    res.render("site/inquiry/index", {})
})

router.get("/:uuid/edit", async function(req, res) {
    const inquiryUuid = req.params.uuid;
    const inquiryData = await database.inquiry.data.get(inquiryUuid);
    await database.inquiry.shared.extend(inquiryData);
    const advisorAll = await database.advisor.all.get();
    const memberAll = await database.member.all.get();
    res.render("site/inquiry/edit", {
        title: [{
            name: "Anfrage",
            link: "/backend/inquiry"
        }, {
            name: "Bearbeiten",
            link: `/backend/inquiry/${inquiryUuid}/edit`
        }],
        inquiry: inquiryData,
        status: database.inquiry.data.status,
        advisor: advisorAll,
        member: memberAll
    })
})

export default router;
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
    const inquiryAll = await database.inquiry.all.get();
    if (inquiryAll !== null) {
        for (const inquiryItem of inquiryAll) {
            await database.inquiry.shared.extend(inquiryItem);
        }        
    }
    res.render("site/inquiry/index", {
        title: [{
            name: "Anfrage",
            link: "/backend/inquiry"
          }],
          inquiry: inquiryAll
    })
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
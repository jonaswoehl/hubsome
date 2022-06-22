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
    let inquiryAll = await database.inquiry.all.get();
    // extend all inquiry items additional information
    await Promise.all(inquiryAll.map(async function(item) {
        // get all members linked to the inquiry
        item.member = await database.inquiryHasResource.member.getMember({
            inquiry_uuid: item.uuid
        });
        // get all sender information for each individual message of the inquiry
        await Promise.all(item.conversation.map(async function(conversationItem) {
            conversationItem.sender.data = await database[conversationItem.sender.resource].data.get(conversationItem.sender.uuid)
        }))
    }))
    res.render("backend/inquiry/index", {
        title: [{
            name: "Anfrage",
            link: "/backend/inquiry"
          }],
          inquiry: inquiryAll
    })
})

router.get("/:uuid/edit", async function(req, res) {
    let uuid = req.params.uuid;
    let inquiryData = await database.inquiry.data.get({
        uuid: uuid
    });
    inquiryData.member = await database.inquiryHasResource.member.getMember({
        inquiry_uuid: uuid
    });
    if (inquiryData.member !== null && inquiryData.member.length > 0) {
        await Promise.all(inquiryData.member.map(async function(memberItem) {
            memberItem.business = await database.business.data.get(memberItem.business_uuid)
        }))
    }
    inquiryData.advisor = await database.inquiryHasResource.advisor.getAdvisor({
        inquiry_uuid: uuid
    });
    if (inquiryData.advisor !== null && inquiryData.advisor.length > 0) {
        await Promise.all(inquiryData.advisor.map(async function(advisorItem) {
            advisorItem.business = await database.business.data.get(advisorItem.business_uuid)
        }))
    };
    if (inquiryData.conversation.length > 0) {
        await Promise.all(inquiryData.conversation.map(async function(conversationItem) {
            conversationItem.sender.data = await database[conversationItem.sender.resource].data.get(conversationItem.sender.uuid)
        }))
    }
    let advisorAll = await database.advisor.all.get();
    let memberAll = await database.member.all.get();
    res.render("backend/inquiry/edit", {
        title: [{
            name: "Anfrage",
            link: "/backend/inquiry"
        }, {
            name: "Bearbeiten",
            link: "/backend/inquiry/" + uuid + "/edit"
        }],
        inquiry: inquiryData,
        status: database.inquiry.data.status,
        advisor: advisorAll,
        member: memberAll
    })
})

export default router;
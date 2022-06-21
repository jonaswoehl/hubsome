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
    let requestAll = await database.request.all.get();
    // extend all request items additional information
    await Promise.all(requestAll.map(async function(item) {
        // get all members linked to the request
        item.member = await database.requestHasResource.member.getMember({
            request_uuid: item.uuid
        });
        // get all sender information for each individual message of the request
        await Promise.all(item.conversation.map(async function(conversationItem) {
            conversationItem.sender.data = await database[conversationItem.sender.resource].data.get(conversationItem.sender.uuid)
        }))
    }))
    res.render("backend/request/index", {
        title: [{
            name: "Anfrage",
            link: "/backend/request"
          }],
          request: requestAll
    })
})

router.get("/:uuid/edit", async function(req, res) {
    let uuid = req.params.uuid;
    let requestData = await database.request.data.get({
        uuid: uuid
    });
    requestData.member = await database.requestHasResource.member.getMember({
        request_uuid: uuid
    });
    if (requestData.member.length > 0) {
        await Promise.all(requestData.member.map(async function(memberItem) {
            memberItem.business = await database.business.data.get(memberItem.business_uuid)
        }))
    }
    if (requestData.conversation.length > 0) {
        await Promise.all(requestData.conversation.map(async function(conversationItem) {
            conversationItem.sender.data = await database[conversationItem.sender.resource].data.get(conversationItem.sender.uuid)
        }))
    }
    res.render("backend/request/edit", {
        title: [{
            name: "Anfrage",
            link: "/backend/request"
        }, {
            name: "Bearbeiten",
            link: "/backend/request/" + uuid + "/edit"
        }],
        request: requestData
    })
})

export default router;
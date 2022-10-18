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
    const chatAll = await database.chat.all.get();
    res.render("site/chat/index", {
        title: [{
            name: "Chat",
            link: "/backend/chat"
        }],
        chat: chatAll
    })
})

router.get("/:uuid/edit", async function(req, res) {
    const chatUuid = req.params.uuid;
    await database.chat.data.setMessageSeen(chatUuid, "request");
    const chatData = await database.chat.data.get(chatUuid);
    res.render("site/chat/edit", {
        title: [{
            name: "Chat",
            link: "/backend/chat"
        }, {
            name: "Bearbeiten",
            link: `/backend/chat/${chatUuid}/edit`
        }],
        chat: chatData
    })
})

export default router;

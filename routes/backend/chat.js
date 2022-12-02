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
    if (chatAll !== null) {
        for (const chatItem of chatAll) {
            await database.chat.shared.extend(chatItem)
        }
    }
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
    const chatData = await database.chat.data.get(chatUuid);
    await database.chat.shared.extend(chatData);
    if (chatData.message !== null) {
        for (const messageItem of chatData.message) {
            await database.message.data.markUnseenSeen(messageItem.uuid);
        }
    }
    const advisorAll = await database.advisor.all.get();
    res.render("site/chat/edit", {
        title: [{
            name: "Chat",
            link: "/backend/chat"
        }, {
            name: "Bearbeiten",
            link: `/backend/chat/${chatUuid}/edit`
        }],
        advisor: advisorAll,
        chat: chatData
    })
})

export default router;

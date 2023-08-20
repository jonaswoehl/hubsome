import express from "express";
const router = express.Router();

import * as database from "../../scripts/database/index.js";

router.get("/", function(req, res) {
    res.render("site/chat/index", {})
})

router.get("/edit", async function(req, res) {
    const chatUuid = req.query.uuid;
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

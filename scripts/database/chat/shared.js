import * as advisor from "../advisor/index.js";
import * as chatHasResource from "../chat_has_resource/index.js";
import * as member from "../member/index.js";
import * as message from "../message/index.js";
import * as user from "../user/index.js";

const database = {
    advisor: advisor,
    chatHasResource: chatHasResource,
    member: member,
    message: message,
    user: user
}

function extend(chatItem, options) {
    return new Promise(async function(resolve, reject) {
        try {
            if (typeof chatItem.config === "string") {
                chatItem.config = JSON.parse(chatItem.config);
            }
            chatItem.unseen = {
                request: 0,
                response: 0
            }
            chatItem.message = await database.chatHasResource.message.getMessage(chatItem.uuid);
            if (chatItem.message !== null) {
                for (const messageItem of chatItem.message) {
                    await database.message.shared.extend(messageItem)
                    if (messageItem.seen == false) {
                        switch (messageItem.resource) {
                            case "advisor":
                                chatItem.unseen.response++;
                                break;
                            case "member":
                                chatItem.unseen.request++;
                                break;
                        }
                    }
                }
            }
            chatItem[chatItem.resource] = await database[chatItem.resource].data.get(chatItem.resource_uuid);
            chatItem._resource = "chat";
            resolve(chatItem)
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}
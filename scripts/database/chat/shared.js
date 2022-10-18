import * as advisor from "../advisor/index.js";
import * as member from "../member/index.js";
import * as user from "../user/index.js";

const database = {
    advisor: advisor,
    member: member,
    user: user
}

function extend(chatItem, options) {
    return new Promise(async function(resolve, reject) {
        try {
            chatItem[chatItem.resource] = await database[chatItem.resource].data.get(chatItem.resource_uuid);
            if (typeof chatItem.conversation === "string") {
                chatItem.conversation = JSON.parse(chatItem.conversation);
            }
            if (typeof chatItem.config === "string") {
                chatItem.config = JSON.parse(chatItem.config);
            }
            chatItem.unseen = {
                request: 0,
                response: 0
            }
            if (chatItem.conversation !== null) {
                await Promise.all(chatItem.conversation.map(async function(conversationItem) {
                    await extendConversationItem(conversationItem);
                    if (conversationItem.seen == false) {
                        chatItem.unseen[conversationItem.type]++;
                    }
                }))
            }
            resolve(chatItem)
        } catch(error) {
            reject(error)
        }
    })
}

function extendConversationItem(conversationItem, options) {
    return new Promise(async function(resolve, reject) {
        try {
            conversationItem.sender.data = await database[conversationItem.sender.resource].data.get(conversationItem.sender.uuid);

            resolve(conversationItem)
        } catch(error) {
            reject(error)
        }
    })
}

export {extend, extendConversationItem}
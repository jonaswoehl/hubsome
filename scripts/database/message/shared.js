import * as advisor from "../advisor/index.js";
import * as member from "../member/index.js";
const database = {
    advisor: advisor,
    member: member
}

function extend(messageData) {
    return new Promise(async function(resolve, reject) {
        try {
            messageData.sender = await database[messageData.resource].data.get(messageData.resource_uuid);
            resolve(messageData)
        } catch(error) {
            console.log("error at extend messageData")
            console.log(messageData)
            reject(error)
        } 
    })
}

export {extend}
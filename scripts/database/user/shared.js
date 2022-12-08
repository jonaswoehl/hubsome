import * as history from "../history/index.js";
import * as gender from "../gender/index.js";
import * as userConfig from "./config.js";
const database = {
    gender: gender,
    history: history,
    user: {
        config: userConfig
    }
}

function extend(userItem) {
    return new Promise(async function(resolve, reject) {
        try {
            userItem.gender = userItem.gender_uuid !== null ? await database.gender.data.get(userItem.gender_uuid) : null;
            userItem.config = await database.user.config.get(userItem.uuid);
            resolve()
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}
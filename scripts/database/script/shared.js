import { get } from "../script_has_resource/data.js";
import { get as getCookieData } from "../cookie/data.js";
import { extend as cookieExtend } from "../cookie/shared.js";
const database = {
    cookie: {
        data: {
            get: getCookieData
        },
        shared: {
            extend: cookieExtend
        }
    },
    script_has_resource: {
        data: {
            get
        }
    }
}

async function extend (scriptItem) {
    try {
        scriptItem.cookie = await database.script_has_resource.data.get(scriptItem.uuid, "cookie");
        if (scriptItem.cookie) {
            const cookieData = [];
            for (const uuid of scriptItem.cookie) {
                const data = await database.cookie.data.get(uuid);
                await database.cookie.shared.extend(data);
                cookieData.push(data)
            }
            scriptItem.cookie = cookieData;
        }
        scriptItem._resource = "script";
        return scriptItem
    } catch(error) {
        throw error
    }
}

export {
    extend
}
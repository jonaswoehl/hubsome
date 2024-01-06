import { get as getApiResource } from "../api_has_resource/data.js";
import * as advisor from "../advisor/index.js";
import * as article from "../article/index.js";
import * as business from "../business/index.js";
import * as division from "../division/index.js";
import * as file from "../file/index.js";
import * as member from "../member/index.js";
import * as membership from "../membership/index.js";
import * as page from "../page/index.js";
import * as post from "../post/index.js";
import * as role from "../role/index.js";
import * as user from "../user/index.js";
import { get as getToken } from "../token/data.js";
const database = {
    advisor,
    article,
    business,
    division,
    file,
    member,
    membership,
    page,
    post,
    role,
    user,
    api_has_resource: {
        data: {
            get: getApiResource
        }
    },
    token: {
        data: {
            get: getToken
        }
    }
}

async function extend(apiItem) {
    try {
        apiItem.config = apiItem.config && apiItem.config !== "" ? JSON.parse(apiItem.config) : null;
        for (const resource of ["advisor", "article", "business", "division", "file", "member", "membership", "page", "post", "role", "user"]) {
            apiItem[resource] = await database.api_has_resource.data.get(apiItem.uuid, resource)
            if (!apiItem[resource]) {
                continue
            }
            const resourceData = [];
            for (const uuid of apiItem[resource]) {
                resourceData.push(await database[resource].data.get(uuid))
            }
            apiItem[resource] = resourceData;
        }
        if (apiItem.token_uuid) {
            apiItem.token = await database.token.data.get(apiItem.token_uuid)
        }
        apiItem._resource = "api";
        return apiItem
    } catch (error) {
        throw error
    }
}

export {
    extend
}
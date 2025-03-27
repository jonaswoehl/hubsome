import { extend as sharedExtend } from "../shared/data.js";
import { get as getToken } from "../token/data.js";
const database = {
    token: {
        data: {
            get: getToken
        }
    }
};

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "advisor",
        code: "advisor"
    },
    {
        resource: "article",
        code: "article"
    },
    {
        resource: "business",
        code: "business"
    },
    {
        resource: "division",
        code: "division"
    },
    {
        resource: "file",
        code: "file"
    },
    {
        resource: "member",
        code: "member"
    },
    {
        resource: "membership",
        code: "membership"
    },
    {
        resource: "page",
        code: "page"
    },
    {
        resource: "post",
        code: "post"
    },
    {
        resource: "role",
        code: "role"
    },
    {
        resource: "user",
        code: "user"
    }
];

/**
 *
 * @param {import("@hubsome/types").API} apiItem
 * @returns {Promise<import("@hubsome/types").API>}
 */
async function extend(apiItem) {
    try {
        apiItem.config =
            apiItem.config && apiItem.config !== ""
                ? JSON.parse(apiItem.config)
                : null;
        await sharedExtend(apiItem, "api", extendableResources);
        if (apiItem.token_uuid) {
            apiItem.token = await database.token.data.get(apiItem.token_uuid);
        }
        apiItem._resource = "api";
        return apiItem;
    } catch (error) {
        throw error;
    }
}

export { extend, extendableResources };

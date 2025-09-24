import type { API, APIRaw, ExtendableResource } from "@types";

import database from "@src/scripts/database/index.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "article",
        code: "article"
    },
    {
        resource: "business",
        code: "business"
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

export async function extend(apiItem: APIRaw): Promise<API> {
    await database.shared.data.extend(apiItem, "api", extendableResources);
    if (apiItem.token_uuid) {
        apiItem.token = await database.token.data.get(apiItem.token_uuid);
    }
    apiItem._resource = "api";
    return apiItem as API;
}

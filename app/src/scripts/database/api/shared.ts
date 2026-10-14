import type { API, APIRaw, ExtendableResource, Resource } from "@types";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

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

/**
 * returns all default extendable resources plus every currently registered custom resource to enable entity-scoping also for custom resources
 */
export function getExtendableResources(): ExtendableResource[] {
    const resourceAll = core.cache.core.get<Resource>("resource");
    if (!resourceAll) {
        return extendableResources;
    }
    return [
        ...extendableResources,
        ...resourceAll.map(item => {
            return { 
                resource: item.code, 
                code: item.code 
            };
        })
    ];
}

export async function extend(apiItem: APIRaw): Promise<API> {
    await database.shared.data.extend(apiItem, "api", getExtendableResources());
    apiItem.token = (await database.token.data.getByResource("api", apiItem.uuid, "access"))
        .map(function (item) {
            const { token: _hash, ...rest } = database.token.shared.extend(item);
            return rest;
        });
    apiItem._resource = "api";
    return apiItem as API;
}

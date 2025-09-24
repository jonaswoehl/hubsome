import type {
    APIResponse,
    LinkageServer,
    ResourceIdentifier,
    Setting
} from "@src/types/index.js";
import core from "@src/scripts/core/index.js";
import { getFetchOptions } from "./shared.js";

let cookie: string | null = null;

/**
 * synchronizes the linkage client (e.g. instance 2) with its server (e.g. instance 1)
 */
export async function initialize(
    resourceToInitialize?: ResourceIdentifier
): Promise<void> {
    const setting = core.cache.core.get<Setting>("setting");
    if (!setting.core.linkage.server) {
        return;
    }
    for (const item of setting.core.linkage.server) {
        try {
            const resourceAvailable = await getResourceAvailable(item);
            if (
                resourceToInitialize &&
                !resourceAvailable.includes(resourceToInitialize)
            ) {
                throw `linkage at ${item.domain} does not provide ${resourceToInitialize} information`;
            }
            for (const resource of resourceAvailable) {
                if (resourceToInitialize && resource !== resourceToInitialize) {
                    continue;
                }
                // filter out all items that where loaded via the linkage
                const cleared = core.cache.core
                    .get<Record<string, any>>(resource)
                    ?.filter(function (cacheItem) {
                        if (!cacheItem._source) {
                            return true;
                        }
                        if (
                            cacheItem._source.type !== "linkage" ||
                            cacheItem._source.domain !== item.domain
                        ) {
                            return true;
                        }
                        return false;
                    }) as Record<string, any>[] | null;
                core.cache.core.set(resource, cleared);
            }
            await core.cache.session.rebuild();
            if (!item.active) {
                continue;
            }
            try {
                for (const resource of resourceAvailable) {
                    const responseList = await fetch(
                        `${item.domain}/api/${resource}/list`,
                        getFetchOptions(item, "server", "get", null, cookie)
                    );
                    const { data: resourceAvailable } =
                        (await responseList.json()) as APIResponse;
                    if (!resourceAvailable) {
                        continue;
                    }
                    let iteration = 0;
                    for (const uuid of resourceAvailable) {
                        try {
                            iteration++;
                            const fetchQuery = {
                                uuid
                            };
                            const responseResourceData = await fetch(
                                `${item.domain}/api/${resource}/get?${new URLSearchParams(fetchQuery)}`,
                                getFetchOptions(
                                    item,
                                    "server",
                                    "get",
                                    null,
                                    cookie
                                )
                            );
                            const { data: resourceData } =
                                (await responseResourceData.json()) as APIResponse;
                            if (!resourceData) {
                                continue;
                            }
                            resourceData._source = {
                                type: "linkage",
                                domain: item.domain,
                                updated: new Date()
                            };
                            resourceData._resource = resource;
                            core.cache.core.addToResource(
                                resource,
                                resourceData
                            );
                        } catch (error) {}
                    }
                }
            } catch (error) {}
        } catch (error) {}
    }
    await core.cache.session.rebuild();
}

async function getResourceAvailable(
    serverItem: LinkageServer
): Promise<ResourceIdentifier[]> {
    const response = await fetch(
        `${serverItem.domain}/api/status`,
        getFetchOptions(serverItem, "server", "get", null, cookie)
    );
    cookie = response.headers.getSetCookie().at(0) ?? null;
    const { data } = (await response.json()) as APIResponse;
    return data.resource;
}

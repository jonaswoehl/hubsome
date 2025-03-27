import * as core from "../core/index.js";
import { Server } from "../database/setting/core/linkage.js";
import { getFetchOptions } from "./shared.js";

let cookie = null;

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceToInitialize] define which resource should be initialized only
 * @returns {Promise<void>}
 */
async function initialize(resourceToInitialize) {
    const setting = core.cache.core.get("setting");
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
                    .get(resource)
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
                    });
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
                        getFetchOptions(item, "get", null, cookie)
                    );
                    const { data: resourceAvailable } =
                        await responseList.json();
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
                                getFetchOptions(item, "get", null, cookie)
                            );
                            const { data: resourceData } =
                                await responseResourceData.json();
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

/**
 *
 * @param {Server} serverItem
 * @returns {Promise<import("@hubsome/types").ResourceIdentifier[]>
 */
async function getResourceAvailable(serverItem) {
    const response = await fetch(
        `${serverItem.domain}/api/status`,
        getFetchOptions(serverItem, "get", null, cookie)
    );
    cookie = response.headers.getSetCookie().at(0);
    const { data } = await response.json();
    return data.resource;
}

export { initialize };

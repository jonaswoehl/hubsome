import * as core from "../core/index.js";
let cookies = null;

/**
 * 
 * @param {string} resourceToInitialize optional string to define which resource should be initialized only 
 * @returns 
 */
async function initialize(resourceToInitialize) {
    const setting = core.cache.core.get("setting");
    if (!setting.core.linkage.server) {
        return
    }
    for (const item of setting.core.linkage.server) {
        try {
            const resourceAvailable = await getResourceAvailable(item);
            if (resourceToInitialize && !resourceAvailable.includes(resourceToInitialize)) {
                throw `linkage at ${item.domain} does not provide ${resourceToInitialize} information`
            }
            for (const resource of resourceAvailable) {
                if (resourceToInitialize && resource !== resourceToInitialize) {
                    continue
                }
                // filter out all items that where loaded via the linkage
                const cleared = core.cache.core.get(resource, false)?.filter(function(cacheItem) {
                    if (!cacheItem._source) {
                        return true
                    }
                    if (cacheItem._source.type !== "linkage" || cacheItem._source.domain !== item.domain) {
                        return true
                    }
                    return false
                })
                core.cache.core.set(resource, cleared)
            }
            await core.cache.session.rebuild();
            if (!item.active) {
                continue
            }
            try {
                for (const resource of resourceAvailable) {
                    const responseList = await fetch(`${item.domain}/api/${resource}/list`, getFetchHeaders(item, "get"));
                    console.log(`[linkage] fetching ${resource} list`)
                    if (responseList.status !== 200) {
                        console.log(`[linkage] ${resource} list fetched with status ${responseList.status}`)
                    }
                    const { 
                        data: resourceAvailable
                    } = await responseList.json();
                    if (!resourceAvailable) {
                        continue
                    }
                    let iteration = 0;
                    for (const uuid of resourceAvailable) {
                        try {
                            iteration++;
                            console.log(`[linkage] caching ${resource} ${iteration} of ${resourceAvailable.length}`)
                            const fetchQuery = {
                                uuid
                            }
                            const responseResourceData = await fetch(`${item.domain}/api/${resource}/get?${new URLSearchParams(fetchQuery)}`, getFetchHeaders(item, "get"));
                            console.log(`[linkage] ${resource} with uuid ${uuid} fetched with status ${responseResourceData.status}`)
                            const { 
                                data: resourceData 
                            } = await responseResourceData.json();
                            if (!resourceData) {
                                continue
                            }
                            resourceData._source = {
                                type: "linkage",
                                domain: item.domain,
                                updated: new Date()
                            }
                            resourceData._resource = resource;
                            core.cache.core.addToResource(resource, resourceData);
    
                        } catch(error) {
                            console.log(error)
                        }
                    }
                }
            } catch(error) {
                console.log(error)
            }
        } catch(error) {
            console.log(error)
        }
    }
    await core.cache.session.rebuild();
    return true
}

function getFetchHeaders(serverItem, method) {
    return {
        method,
        headers: {
            "Authorization": `Bearer ${serverItem.token}`,
            "Cookie": cookies ?? ""
        }
    }
}

async function getResourceAvailable(serverItem) {
    const response = await fetch(`${serverItem.domain}/api/status`, getFetchHeaders(serverItem, "get"));
    cookies = response.headers.getSetCookie().at(0);
    const { data } = await response.json();
    return data.resource
}

export {
    initialize
}
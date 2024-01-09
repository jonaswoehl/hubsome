import * as core from "../core/index.js";

async function initialize() {
    const setting = core.cache.core.get("setting");
    if (setting.core.linkage.server) {
        for (const item of setting.core.linkage.server) {
            const resourceAvailable = await getResourceAvailable(item);
            console.log(resourceAvailable)
            try {
                for (const resource of resourceAvailable) {
                    const responseList = await fetch(`${item.domain}/api/${resource}/list`, {
                        method: "get",
                        headers: {
                            "Authorization": `Bearer ${item.token}`
                        }
                    });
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
        }
    }
    await core.cache.session.rebuild();
    return true
}

function getFetchHeaders(serverItem, method) {
    return {
        method,
        headers: {
            "Authorization": `Bearer ${serverItem.token}`
        }
    }
}

async function getResourceAvailable(serverItem) {
    const response = await fetch(`${serverItem.domain}/api/status`, getFetchHeaders(serverItem, "get"));
    const { data } = await response.json();
    return data.resource
}

export {
    initialize
}
import * as core from "../core/index.js";

async function initialize() {
    const resourceToProcess = ["article", "advisor", "business", "member", "membership"];
    const setting = core.cache.core.get("setting");
    if (setting.core.linkage.server) {
        for (const item of setting.core.linkage.server) {
            try {
                for (const resource of resourceToProcess) {
                    if (!["advisor", "article"].includes(resource)) {
                        continue
                    }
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
                    for (const uuid of resourceAvailable) {
                        const fetchQuery = {
                            uuid
                        }
                        const responseResourceData = await fetch(`${item.domain}/api/${resource}/get?${new URLSearchParams(fetchQuery)}`, {
                            method: "get",
                            headers: {
                                "Authorization": `Bearer ${item.token}`
                            }
                        });
                        console.log(`[linkage] ${resource} with uuid ${uuid} fetched with status ${responseResourceData.status}`)
                        const { 
                            data: resourceData 
                        } = await responseResourceData.json();
                        resourceData._source = "linkage";
                        core.cache.core.addToResource(resource, resourceData);
                    }
                }
            } catch(error) {
                console.log(error)
            }
        }
    }
    return true
}

export {
    initialize
}
import * as coreCache from "../core/cache/core.js";
const core = {
    cache: {
        core: coreCache
    }
}

export default function(options) {
    try {
        const setting = core.cache.core.get("setting");
        const resource = core.cache.core.get("resource");
        switch (options.hash.type) {
            case "resource":
                if (!setting.core.terminology.resource[options.hash.term] && options.hash.alias) {
                    const resourceAliasData = resource.find(function(item) {
                        return item.template === options.hash.term && item.code === options.hash.alias
                    });
                    if (!resourceAliasData) {
                        throw `resource ${options.hash.term} not found`
                    }
                    return resourceAliasData.name
                }
                return setting.core.terminology.resource[options.hash.term]
        }
    } catch(error) {
        console.log(error)
        return ""
    }
}
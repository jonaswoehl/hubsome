import { core as cacheCore } from "../core/cache/index.js";

export default function(options) {
    try {
        const setting = cacheCore.get("setting");
        switch (options.hash.type) {
            case "resource":
                if (!setting.core.terminology.resource[options.hash.term]) {
                    throw "resource not found"
                }
                return setting.core.terminology.resource[options.hash.term]
        }
    } catch(error) {
        console.log(error)
        return ""
    }
}
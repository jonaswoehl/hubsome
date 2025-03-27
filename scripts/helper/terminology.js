import * as coreCache from "../core/cache/core.js";
const core = {
    cache: {
        core: coreCache
    }
};

/**
 *
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string | null}
 */
export default function (options) {
    try {
        const setting = core.cache.core.get("setting");
        const resource = core.cache.core.get("resource");
        const { _resource_alias } = this;
        switch (options.hash.type) {
            case "resource":
                if (!setting.core.terminology.resource[options.hash.term]) {
                    const resourceAliasData = resource.find(function (item) {
                        return (
                            item.code ===
                            (options.hash.alias ||
                                _resource_alias ||
                                options.hash.term)
                        );
                    });
                    if (!resourceAliasData) {
                        throw `resource ${options.hash.term} not found`;
                    }
                    return resourceAliasData.name;
                }
                return setting.core.terminology.resource[options.hash.term];
            default:
                throw "invalid type";
        }
    } catch (error) {
        return null;
    }
}

import type {
    Setting,
    HelperOptions,
    Resource,
    SettingCoreTerminology
} from "@types";

import core from "@src/scripts/core/index.js";

interface Options extends HelperOptions {
    hash: {
        type: "resource";
        term: keyof SettingCoreTerminology["resource"];
        alias: string;
    };
}

export default function (this: any, options: Options): string | null {
    try {
        const setting = core.cache.core.get<Setting>("setting");
        const resource = core.cache.core.get<Resource>("resource");
        const { _resource_alias } = this;
        switch (options.hash.type) {
            case "resource":
                if (!setting.core.terminology.resource[options.hash.term] && resource) {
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
        console.log(error)
        return null;
    }
}

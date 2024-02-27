import { Init as SettingCoreAccessInit } from "./core/access.js";
import { Init as SettingCoreArticleInit } from "./core/article.js";
import { Init as SettingCoreBrandInit } from "./core/brand.js";
import { Init as SettingCoreImageInit } from "./core/image.js";
import { Init as SettingCoreLanguageInit } from "./core/language.js";
import { Init as SettingCoreLinkInit } from "./core/link.js";
import { Init as SettingCoreLinkageInit } from "./core/linkage.js";
import { Init as SettingCoreRouterInit } from "./core/router.js";
import { Init as SettingCoreSeoInit } from "./core/seo.js";
import { Init as SettingCoreSocialInit } from "./core/social.js";
import { Init as SettingCoreStatusInit } from "./core/status.js";
import { Init as SettingCoreTerminologyInit } from "./core/terminology.js";
import { Init as SettingThemeViewInit } from "./theme/view.js";

class Insert {
    constructor(kind, type, data) {
        this.kind = kind;
        this.type = type;
        this.data = JSON.stringify(data);
    }
}

const initMap = {
    core: {
        access: new SettingCoreAccessInit(),
        article: new SettingCoreArticleInit(),
        brand: new SettingCoreBrandInit(),
        image: new SettingCoreImageInit(),
        language: new SettingCoreLanguageInit(),
        link: new SettingCoreLinkInit(),
        linkage: new SettingCoreLinkageInit(),
        router: new SettingCoreRouterInit(),
        seo: new SettingCoreSeoInit(),
        social: new SettingCoreSocialInit(),
        status: new SettingCoreStatusInit(),
        terminology: new SettingCoreTerminologyInit()
    },
    theme: {
        view: new SettingThemeViewInit()
    }
}

export default {
    column: {
        id: {
            type: "SMALLINT(4)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        kind: {
            type: "VARCHAR(50)",
            required: true
        },
        type: {
            type: "VARCHAR(50)",
            required: true
        },
        data: {
            type: "TEXT",
            default: null
        },
        updated_at: {
            type: "DATETIME",
            default: null,
            on_update: "CURRENT_TIMESTAMP"
        },
        updated_by: {
            type: "VARCHAR(36)",
            default: null
        }
    },
    insert: [
        new Insert("core", "access", initMap.core.access),
        new Insert("core", "article", initMap.core.article),
        new Insert("core", "brand", initMap.core.brand),
        new Insert("core", "image", initMap.core.image),
        new Insert("core", "language", initMap.core.language),
        new Insert("core", "link", initMap.core.link),
        new Insert("core", "linkage", initMap.core.linkage),
        new Insert("core", "router", initMap.core.router),
        new Insert("core", "seo", initMap.core.seo),
        new Insert("core", "social", initMap.core.social),
        new Insert("core", "status", initMap.core.status),
        new Insert("core", "terminology", initMap.core.terminology),
        new Insert("theme", "view", initMap.theme.view)
    ],
    defaultInsertCheck: function(records) {
        const insertArray = [];
        const deleteArray = [];
        for (const kind in initMap) {
            for (const type in initMap[kind]) {
                const databaseItem = records.find(function(item) {
                    return item.kind === kind && item.type === type
                })
                const blueprint = initMap[kind][type];
                if (!databaseItem) {
                    insertArray.push(new Insert(kind, type, blueprint))
                    continue
                }
                const hasSameKeys = compareRecursive(blueprint, JSON.parse(databaseItem.data))
                if (hasSameKeys) {
                    continue
                }
                console.log(`setting ${databaseItem.kind} ${databaseItem.type} does not have same keys as init`)
                const merged = mergeRecursive(blueprint, JSON.parse(databaseItem.data));
                console.log(merged)
                insertArray.push(new Insert(kind, type, merged));
                deleteArray.push(databaseItem)
                function compareRecursive(blueprint, object) {
                    try {
                        if (typeof blueprint !== "object") {
                            return true
                        }
                        if (typeof blueprint !== typeof object) {
                            throw `type of blueprint not matching original`
                        }
                        for (const key in blueprint) {
                            if (typeof blueprint[key] !== typeof object[key]) {
                                throw `typeof blueprint not matching typeof object at key ${key}`
                            }
                            compareRecursive(blueprint[key], object[key])
                        }
                        return true
                    } catch(error) {
                        // console.log(`error checking setting ${kind} ${type}: ${error}`)
                        return false
                    }
                }

                function mergeRecursive(blueprint, object) {
                    const merged = structuredClone(blueprint);
                    test(merged, object)
                    return merged
                    function test(intermediate, object) {
                        for (const key in blueprint) {
                            // content is the same
                            if (JSON.stringify(intermediate[key]) === JSON.stringify(object[key])) {
                                console.log(`is same at key ${key}`)
                                continue
                            }
                            console.log(intermediate[key], object[key])
                            if (key in object === false) {
                                console.log(`key ${key} is not in object`)
                                continue
                            }
                            intermediate[key] = object[key]
                            test(intermediate[key], object[key])
                        }
                    }
                }
            }
        }
        return [
            insertArray.length > 0 ? insertArray : null,
            deleteArray.length > 0 ? deleteArray : null
        ]
    }
}
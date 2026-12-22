import type {
    DatabaseTableDefinition,
    SettingCoreType,
    SettingInsert,
    SettingKind,
    SettingRaw,
    SettingThemeType,
    SettingType
} from "@types";

import { Init as SettingCoreAccessInit } from "@src/scripts/database/setting/core/access.js";
import { Init as SettingCoreArticleInit } from "@src/scripts/database/setting/core/article.js";
import { Init as SettingCoreBrandInit } from "@src/scripts/database/setting/core/brand.js";
import { Init as SettingCoreImageInit } from "@src/scripts/database/setting/core/image.js";
import { Init as SettingCoreLanguageInit } from "@src/scripts/database/setting/core/language.js";
import { Init as SettingCoreLinkInit } from "@src/scripts/database/setting/core/link.js";
import { Init as SettingCoreLinkageInit } from "@src/scripts/database/setting/core/linkage.js";
import { Init as SettingCoreRouterInit } from "@src/scripts/database/setting/core/router.js";
import { Init as SettingCoreOrderInit } from "@src/scripts/database/setting/core/order.js";
import { Init as SettingCoreBackupInit } from "@src/scripts/database/setting/core/backup.js";
import { Init as SettingCoreInvoiceInit } from "@src/scripts/database/setting/core/invoice.js";
import { Init as SettingCoreSecurityInit } from "@src/scripts/database/setting/core/security.js";
import { Init as SettingCoreSeoInit } from "@src/scripts/database/setting/core/seo.js";
import { Init as SettingCoreSocialInit } from "@src/scripts/database/setting/core/social.js";
import { Init as SettingCoreStatusInit } from "@src/scripts/database/setting/core/status.js";
import { Init as SettingThemeViewInit } from "@src/scripts/database/setting/theme/view.js";
import { Init as SettingThemeEditorInit } from "@src/scripts/database/setting/theme/editor.js";
import { Init as SettingThemeConsentInit } from "@src/scripts/database/setting/theme/consent.js";
import { Init as SettingThemeConfigInit } from "@src/scripts/database/setting/theme/config.js";

import { compareRecursive } from "@src/scripts/shared/object.js";

class Insert implements SettingInsert {
    kind: SettingInsert["kind"];
    type: SettingInsert["type"];
    data: SettingInsert["data"] | string;
    constructor(
        kind: SettingKind,
        type: SettingType,
        data: Record<string, any>
    ) {
        this.kind = kind;
        this.type = type;
        this.data = data;
    }
}

const initMap: {
    core: Record<SettingCoreType, any>;
    theme: Record<SettingThemeType, any>;
} = {
    core: {
        access: new SettingCoreAccessInit(),
        article: new SettingCoreArticleInit(),
        brand: new SettingCoreBrandInit(),
        image: new SettingCoreImageInit(),
        language: new SettingCoreLanguageInit(),
        link: new SettingCoreLinkInit(),
        linkage: new SettingCoreLinkageInit(),
        router: new SettingCoreRouterInit(),
        order: new SettingCoreOrderInit(),
        invoice: new SettingCoreInvoiceInit(),
        backup: new SettingCoreBackupInit(),
        security: new SettingCoreSecurityInit(),
        seo: new SettingCoreSeoInit(),
        social: new SettingCoreSocialInit(),
        status: new SettingCoreStatusInit()
    },
    theme: {
        view: new SettingThemeViewInit(),
        editor: new SettingThemeEditorInit(),
        consent: new SettingThemeConsentInit(),
        config: new SettingThemeConfigInit()
    }
};

const schema: DatabaseTableDefinition<SettingRaw, SettingInsert> = {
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
            type: "JSONB",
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
        new Insert("core", "order", initMap.core.order),
        new Insert("core", "invoice", initMap.core.invoice),
        new Insert("core", "backup", initMap.core.backup),
        new Insert("core", "security", initMap.core.security),
        new Insert("core", "seo", initMap.core.seo),
        new Insert("core", "social", initMap.core.social),
        new Insert("core", "status", initMap.core.status),
        new Insert("theme", "view", initMap.theme.view),
        new Insert("theme", "editor", initMap.theme.editor),
        new Insert("theme", "consent", initMap.theme.consent),
        new Insert("theme", "config", initMap.theme.config)
    ],
    defaultInsertCheck: function (records) {
        const insertArray: SettingInsert[] = [];
        const deleteArray: SettingRaw[] = [];
        for (const record of records ?? []) {
            const known = record.kind in initMap
                && record.type in initMap[record.kind as SettingKind];
            if (!known) {
                deleteArray.push(record);
            }
        }
        for (const kind in initMap) {
            for (const type in initMap[kind as SettingKind]) {
                const databaseItem = records?.find(function (item) {
                    return item.kind === kind && item.type === type;
                });

                /**
                 * helper function to get the proper setting blueprint
                 */
                function getBlueprint(
                    kind: SettingKind,
                    type: SettingType
                ): Record<string, any> {
                    switch (kind) {
                        case "core":
                            return initMap.core[type as SettingCoreType];
                        case "theme":
                            return initMap.theme[type as SettingThemeType];
                        default:
                            // Handle cases where kind might be something else
                            throw "invalid setting kind";
                    }
                }

                const blueprint = getBlueprint(
                    kind as SettingKind,
                    type as SettingType
                );

                if (!databaseItem) {
                    insertArray.push(
                        new Insert(
                            kind as SettingKind,
                            type as SettingType,
                            blueprint
                        )
                    );
                    continue;
                }
                const hasSameKeys = compareRecursive(
                    blueprint,
                    databaseItem.data
                ) && hasKeysRecursive(blueprint, databaseItem.data);
                if (hasSameKeys) {
                    continue;
                }
                const merged = mergeRecursive(blueprint, databaseItem.data);
                insertArray.push(
                    new Insert(kind as SettingKind, type as SettingType, merged)
                );
                deleteArray.push(databaseItem);

                /**
                 * the blueprint with what is stored - a stored value wins, a key only the blueprint
                 * has is added, also within nested objects (e.g. the term of a new resource in
                 * `core.status.setup`). keys only the stored object has are kept below the
                 * top level
                 */
                function mergeRecursive(
                    blueprint: Record<string, any>,
                    object: Record<string, any>
                ): Record<string, any> {
                    const merged = structuredClone(blueprint);
                    for (const key in blueprint) {
                        if (key in object === false) {
                            continue;
                        }
                        const blueprintValue = blueprint[key];
                        const objectValue = object[key];
                        if (isPlainObject(blueprintValue) && isPlainObject(objectValue)) {
                            merged[key] = {
                                ...objectValue,
                                ...mergeRecursive(blueprintValue, objectValue)
                            };
                            continue;
                        }
                        merged[key] = objectValue;
                    }
                    return merged;
                }

                function isPlainObject(value: unknown): value is Record<string, any> {
                    return typeof value === "object" && value !== null && !Array.isArray(value);
                }

                /** whether the stored object has every key of the blueprint, nested ones included */
                function hasKeysRecursive(
                    blueprint: Record<string, any>,
                    object: Record<string, any>
                ): boolean {
                    for (const key in blueprint) {
                        if (!isPlainObject(object) || key in object === false) {
                            return false;
                        }
                        if (isPlainObject(blueprint[key]) && isPlainObject(object[key]) && !hasKeysRecursive(blueprint[key], object[key])) {
                            return false;
                        }
                    }
                    return true;
                }
            }
        }
        return [
            insertArray.length > 0 ? insertArray : null,
            deleteArray.length > 0 ? deleteArray : null
        ];
    }
};

export default schema;

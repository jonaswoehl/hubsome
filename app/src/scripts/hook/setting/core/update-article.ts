import type {
    ResourceUUID,
    Setting,
    SettingCoreArticle
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

/**
 * updates the article settings - for now the inheritance of variants: with `inherit` and `overwrite` both on, fields
 * a variant leaves empty are filled from its parent article
 */
export default async function (
    articleData: SettingCoreArticle,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreArticle> {
    const parent = articleData?.relationship?.parent;
    if (typeof parent?.inherit !== "boolean" || typeof parent?.overwrite !== "boolean") {
        throw "the article settings need relationship.parent.inherit and relationship.parent.overwrite as true or false";
    }
    const current = core.cache.core.get<Setting>("setting").core.article;
    const data: SettingCoreArticle = {
        ...current,
        relationship: {
            ...current.relationship,
            parent: { inherit: parent.inherit, overwrite: parent.overwrite }
        }
    };
    await database.setting.core.article.update(data, updatedBy);
    await core.cache.core.initializeResource("setting");
    // the variants are extended with the values of their parent while the cache is built
    await core.cache.core.initializeResource("article");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.article;
}

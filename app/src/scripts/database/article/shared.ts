import type {
    Article,
    ArticleRaw,
    ExtendableResource,
    ExtendIssuer,
    Setting
} from "@types";
import type { Field, ResourceBase, ResourceReader } from "@types";
import verifyPolicy from "@src/scripts/hook/policy/verify.js";

import database from "@src/scripts/database/index.js";

import {
    extend as sharedExtend,
    getParent as sharedGetParent
} from "@src/scripts/database/shared/data.js";
import {
    extendFieldData,
    markField
} from "@src/scripts/database/field/shared.js";
import { get } from "@src/scripts/core/cache/core.js";
import setup from "@src/scripts/database/article/setup.js";
import { getState } from "@src/scripts/shared/stock.js";
import { extendEditorColumns } from "@src/scripts/editor/editor.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "article",
        code: "child"
    },
    {
        resource: "tag",
        code: "tag"
    },
    {
        resource: "promotion",
        code: "promotion"
    }
];

type ArticleExtendOptions = {
    issuer?: ExtendIssuer;
    prefer_cache?: boolean | undefined;
};

export async function extend(
    articleItem: ArticleRaw,
    options?: ArticleExtendOptions
): Promise<Article> {
    articleItem.parent = null;
    articleItem.child = null;
    await extendEditorColumns(articleItem, setup.column);
    switch (options?.issuer) {
        case "shared_get_children":
        case "shared_extend":
            break;
        case "shared_get_parent":
            await sharedExtend(articleItem, "article", extendableResources, {
                ...options,
                skip_extend: true
            });
            break;
        default:
            await sharedExtend(
                articleItem,
                "article",
                extendableResources,
                options
            );
            break;
    }
    // only process article that may have a parent
    articleItem.parent = !articleItem.version
        ? await sharedGetParent(articleItem.uuid, "article", "child")
        : null;
    if (articleItem.parent) {
        const setting: Setting = get("setting");
        if (setting.core.article.relationship.parent.inherit) {
            if (setting.core.article.relationship.parent.overwrite == true) {
                // taken as a whole - not merged block by block, key by key with the parent's
                const whole = new Set([
                    "description",
                    ...(get<Field>("field") ?? [])
                        .filter(item => item.resource === "article" && (item.type === "editor" || item.type === "json"))
                        .map(item => item.code)
                ]);
                checkParentOverwrite(articleItem, articleItem.parent, true);

                /**
                 * inherits certain properties from parent to child article items
                 */
                function checkParentOverwrite(
                    item: Record<string, any>,
                    parent: Record<string, any>,
                    root = false
                ) {
                    if (!item || !parent) {
                        return;
                    }
                    for (const key in item) {
                        if (root && whole.has(key)) {
                            if (item[key] === null) {
                                item[key] = parent[key];
                            }
                            continue;
                        }
                        switch (key) {
                            // do not inherit certain properties by default
                            case "child":
                            case "reference_number":
                            case "version":
                                continue;
                            default:
                                if (item[key] === null || item[key] === "") {
                                    item[key] = parent[key];
                                }
                                if (
                                    typeof item[key] === "object" &&
                                    typeof parent[key] === "object"
                                ) {
                                    checkParentOverwrite(
                                        item[key],
                                        parent[key]
                                    );
                                }
                                break;
                        }
                    }
                }
            }
        }
    }
    if (articleItem.vendor_uuid) {
        articleItem.vendor = await database.business.data.get(
            articleItem.vendor_uuid
        );
        if (articleItem.vendor) {
            await database.business.shared.extend(articleItem.vendor);
        }
    }
    markField("article", articleItem);
    await extendFieldData(articleItem);
    if (articleItem.currency_uuid) {
        articleItem.currency = await database.currency.data.get(
            articleItem.currency_uuid
        );
    }
    if (articleItem.unit_uuid) {
        articleItem.unit = await database.unit.data.get(articleItem.unit_uuid);
    }
    if (articleItem.tax_rate_uuid) {
        articleItem.tax_rate = await database.tax_rate.data.get(
            articleItem.tax_rate_uuid
        );
    }
    Object.assign(articleItem, getState(articleItem));
    articleItem._resource = "article";
    return articleItem as Article;
}

/** not bound to a membership and a policy lets the reader in - see `ResourceVisibility`. whether it is published is
 * checked before, for every resource */
export function isVisible(item: Record<string, unknown>, reader: ResourceReader): boolean {
    return !item.membership && verifyPolicy(item as unknown as ResourceBase, reader?.item as never, reader?.resource);
}

import type {
    Article,
    ArticleRaw,
    ExtendableResource,
    ExtendIssuer,
    Setting
} from "@types";

import * as databaseFile from "@src/scripts/database/file/index.js";
import * as databaseSetting from "@src/scripts/database/setting/index.js";
import * as databaseBusiness from "@src/scripts/database/business/index.js";
import * as databaseCurrency from "@src/scripts/database/currency/index.js";
import * as databaseTaxRate from "@src/scripts/database/tax_rate/index.js";
import * as databaseUnit from "@src/scripts/database/unit/index.js";
import {
    extend as sharedExtend,
    getParent as sharedGetParent
} from "@src/scripts/database/shared/data.js";
import {
    extendFieldData,
    markField
} from "@src/scripts/database/field/shared.js";
import { get } from "@src/scripts/core/cache/core.js";
const database = {
    business: databaseBusiness,
    currency: databaseCurrency,
    tax_rate: databaseTaxRate,
    unit: databaseUnit,
    file: databaseFile,
    setting: databaseSetting
};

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
                checkParentOverwrite(articleItem, articleItem.parent);

                /**
                 * inherits certain properties from parent to child article items
                 */
                function checkParentOverwrite(
                    item: Record<string, any>,
                    parent: Record<string, any>
                ) {
                    if (!item || !parent) {
                        return;
                    }
                    for (const key in item) {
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
    articleItem._resource = "article";
    return articleItem as Article;
}

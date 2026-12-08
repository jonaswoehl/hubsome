import type { ArticleUpdate, Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { validateSlug } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const articleData: ArticleUpdate = {
            uuid,
            reference_number: getValueFromTarget("reference_number", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            slug: getValueFromTarget("slug", target, "string"),
            page_uuid: getValueFromTarget("page_uuid", target, "string"),
            sitemap_exclude: getValueFromTarget("sitemap_exclude", target, "boolean"),
            version: getValueFromTarget("version", target, "boolean"),
            published: getValueFromTarget("published", target, "boolean"),
            description: JSON.parse(getValueFromTarget("description", target, "string") || "null"),
            price_cost: getValueFromTarget("price_cost", target, "number"),
            price_sales: getValueFromTarget("price_sales", target, "number"),
            stock: getValueFromTarget("stock", target, "number"),
            stock_managed: getValueFromTarget("stock_managed", target, "boolean"),
            sold_out_manual: getValueFromTarget("sold_out_manual", target, "boolean"),
            currency_uuid: getValueFromTarget("currency", target, "string"),
            unit_uuid:getValueFromTarget("unit", target, "string"),
            tax_rate_uuid: getValueFromTarget("tax_rate", target, "string"),
            vendor_uuid: getValueFromTarget("vendor", target, "string"),
            updated_by,
            tag: (() => {
                let internal: string[] | null = null;
                let external: string[] | null = null;
                try {
                    internal = getValueFromTarget<string | null>("tag_internal", target, "string")?.split(",") ?? null
                } catch(error) {}
                try {
                    external = getValueFromTarget<string | null>("tag_external", target, "string")?.split(",") ?? null
                } catch(error) {}
                if (!internal && !external) {
                    return null
                }
                return [...(internal ?? []), ...(external ?? [])]
            })(),
            child: getValueFromTarget<string | null>("child", target, "string")?.split(",") ?? null
        };
        validateSlug(articleData.slug, "article", { uuid, optional: true });
        await hook["article/update"](articleData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Article {name} updated successfully.", { name: articleData.name })
        );
    } catch (error) {
        console.log(error)
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the article: {error}", { error })
        );
    }
}

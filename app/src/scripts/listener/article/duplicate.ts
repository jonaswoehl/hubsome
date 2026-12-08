import type { Article, ArticleUpdate, Context, ResourceFieldUpdate, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * duplicates an article, e.g. from the resource list: the copy gets the name with the addition "(Copy)" and the slug
 * with the addition "-copy" - along with the description, the prices, the currency, the unit, the tax rate, the
 * manufacturer, the tags and the values of the fields (except unique ones). the item number stays empty, it identifies
 * the original (e.g. in other systems), and the stock starts at 0, it is the stock of the original. the variants are not
 * copied, a variant belongs to one article only. the copy is inactive, so it can not be sold unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const article = core.cache.core.getResourceByKey<Article>("article", "uuid", options.uuid);
        const { uuid: issuer } = session.getIssuer();
        const name = locale.translate("{title} (Copy)", { title: article.name });
        const slug = article.slug ? shared.slug.getCopy(article.slug) : null;
        const articleCreated = await hook["article/create"]({ name, created_by: issuer });
        if (!articleCreated) {
            throw "the copy was not created";
        }
        const articleData: ArticleUpdate & { field?: ResourceFieldUpdate[] | null } = {
            uuid: articleCreated.uuid,
            name,
            reference_number: null,
            slug,
            page_uuid: article.page_uuid,
            sitemap_exclude: article.sitemap_exclude,
            version: false,
            published: false,
            description: article.description,
            price_cost: article.price_cost,
            price_sales: article.price_sales,
            stock: 0,
            stock_managed: article.stock_managed,
            // a state of the original, not of the kind of article - the copy is not sold out by hand
            sold_out_manual: false,
            currency_uuid: article.currency_uuid,
            unit_uuid: article.unit_uuid,
            tax_rate_uuid: article.tax_rate_uuid,
            vendor_uuid: article.vendor_uuid,
            updated_by: issuer,
            tag: article.tag?.map(({ uuid }) => uuid) ?? null,
            child: null,
            field: shared.field.getCopyValues(article)
        };
        await hook["article/update"](articleData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Article {name} duplicated as {copy}.", { name: article.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the article: {error}", { error })
        );
        throw error;
    }
}

import type { Context, Page, PageUpdate, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * duplicates a page, e.g. from the resource list: the copy gets the title with the addition "(Copy)" and the slug
 * with the addition "-copy" - along with the content, the settings, the tags, policies, collections and the values of
 * the fields (except unique ones). the copy is a draft, so it does not go live unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const page = core.cache.core.getResourceByKey<Page>("page", "uuid", options.uuid);
        if (!page) {
            throw `page with uuid ${options.uuid} not found`;
        }
        const { uuid: issuer } = session.getIssuer();
        const slug = shared.slug.getCopy(page.slug);
        const title = locale.translate("{title} (Copy)", { title: page.title ?? page.slug });
        const pageCreated = await hook["page/create"]({ slug, title, created_by: issuer });
        const pageData: PageUpdate = {
            uuid: pageCreated.uuid,
            slug,
            title,
            description: page.description,
            content: page.content,
            meta_title: page.meta_title,
            meta_description: page.meta_description,
            restricted: page.restricted,
            published: false,
            search_exclude: page.search_exclude,
            sitemap_exclude: page.sitemap_exclude,
            param_allow: page.param_allow,
            updated_by: issuer,
            tag: page.tag?.map(({ uuid }) => uuid) ?? null,
            policy: page.policy?.map(({ uuid }) => uuid) ?? null,
            collection: page.collection?.map(({ uuid }) => uuid) ?? null,
            field: shared.field.getCopyValues(page)
        };
        await hook["page/update"](pageData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Page {slug} duplicated as {copy}.", { slug: page.slug, copy: slug })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the page: {error}", { error })
        );
        throw error;
    }
}

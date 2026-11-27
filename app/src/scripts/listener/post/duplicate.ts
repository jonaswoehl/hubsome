import type { Context, Post, PostUpdate, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * duplicates a post, e.g. from the resource list - like listener page/duplicate: the copy gets the title with the
 * addition "(Copy)" and the slug with the addition "-copy", along with the content, the settings, the tags, policies,
 * collections, authors and the values of the fields (except unique ones). the copy is a draft that is not featured and
 * has no publishing date, so it does not go live or show up prominently unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const post = core.cache.core.getResourceByKey<Post>("post", "uuid", options.uuid);
        if (!post) {
            throw `post with uuid ${options.uuid} not found`;
        }
        const { uuid: issuer } = session.getIssuer();
        const slug = shared.slug.getCopy(post.slug);
        const title = locale.translate("{title} (Copy)", { title: post.title ?? post.slug });
        const postCreated = await hook["post/create"]({ slug, title, created_by: issuer });
        const postData: PostUpdate = {
            uuid: postCreated.uuid,
            slug,
            title,
            excerpt: post.excerpt,
            content: post.content,
            meta_title: post.meta_title,
            meta_description: post.meta_description,
            restricted: post.restricted,
            published: false,
            featured: false,
            search_exclude: post.search_exclude,
            sitemap_exclude: post.sitemap_exclude,
            param_allow: post.param_allow,
            updated_by: issuer,
            tag: post.tag?.map(({ uuid }) => uuid) ?? null,
            policy: post.policy?.map(({ uuid }) => uuid) ?? null,
            collection: post.collection?.map(({ uuid }) => uuid) ?? null,
            author: post.author?.map(({ uuid }) => uuid) ?? null,
            field: shared.field.getCopyValues(post)
        };
        await hook["post/update"](postData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Post {slug} duplicated as {copy}.", { slug: post.slug, copy: slug })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the post: {error}", { error })
        );
        throw error;
    }
}

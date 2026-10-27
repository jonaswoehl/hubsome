import type { Context, ListenerTarget, PostInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const postData: PostInsert = {
            slug: getValueFromTarget("slug", target, "string"),
            title: getValueFromTarget("title", target, "string"),
            created_by
        };
        await hook["post/create"](postData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Post {slug} created successfully.", { slug: postData.slug })
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the post: {error}", { error })
        );
        throw error;
    }
}

import type { Context, ListenerTarget, PostInsert } from "@src/types/index.js";

import { completeCreate, validateSlug } from "@src/scripts/listener/shared.js";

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
        validateSlug(postData.slug, "post");
        await hook["post/create"](postData);
        await completeCreate(client, "post");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Post {slug} created successfully.", { slug: postData.slug })
        );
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

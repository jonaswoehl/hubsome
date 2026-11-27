import type { ArticleInsert, Context, ListenerTarget } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        const { uuid: created_by } = session.getIssuer();
        client.execute("toggleLoadingOverlay", true);
        const articleData: ArticleInsert = {
            name: getValueFromTarget("name", target, "string"),
            created_by
        };
        articleData.created_by = created_by;
        await hook["article/create"](articleData);
        await completeCreate(client, "article");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Article {name} created successfully.", { name: articleData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the article: {error}", { error })
        );
        throw error;
    }
}

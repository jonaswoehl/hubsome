import type { Context, ListenerTarget, PageInsert } from "@src/types/index.js";

import { completeCreate, validateSlug } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const pageData: PageInsert = {
            slug: getValueFromTarget("slug", target, "string"),
            title: getValueFromTarget("title", target, "string"),
            created_by
        };
        validateSlug(pageData.slug, "page");
        await hook["page/create"](pageData);
        await completeCreate(client, "page");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Page {slug} created successfully.", { slug: pageData.slug })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the page: {error}", { error })
        );
        throw error;
    }
}

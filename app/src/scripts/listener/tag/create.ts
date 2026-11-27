import type { Context, ListenerTarget, TagInsert } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const tagData: TagInsert = {
            name: getValueFromTarget("name", target, "string"),
            slug: getValueFromTarget("slug", target, "string"),
            internal: getValueFromTarget("internal", target, "boolean"),
            created_by
        };
        await hook["tag/create"](tagData);
        await completeCreate(client, "tag");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Tag {name} created successfully.", { name: tagData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the tag: {error}", { error })
        );
        throw error;
    }
}

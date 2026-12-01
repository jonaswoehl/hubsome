import type { Context, ListenerTarget, ResourceUUID, TagUpdate } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing tag uuid";
        }
        const tagData: TagUpdate = {
            uuid,
            name: getValueFromTarget("name", target, "string"),
            slug: getValueFromTarget("slug", target, "string"),
            description: JSON.parse(getValueFromTarget("description", target, "string") || "null"),
            internal: getValueFromTarget("internal", target, "boolean"),
            published: getValueFromTarget("published", target, "boolean"),
            updated_by
        };
        await hook["tag/update"](tagData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Tag {name} updated successfully.", { name: tagData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the tag: {error}", { error })
        );
        throw error;
    }
}

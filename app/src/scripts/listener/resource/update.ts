import type { Context, ListenerTarget, ResourceUpdate, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const resourceData: ResourceUpdate = {
            uuid,
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            description: getValueFromTarget("description", target, "string"),
            template: getValueFromTarget("template", target, "string"),
            identifier: getValueFromTarget("identifier", target, "string"),
            updated_by
        };
        await hook["resource/update"](resourceData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Resource {name} updated successfully.", { name: resourceData.name })
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the resource: {error}", { error })
        );
    }
}

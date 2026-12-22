import type { Context, ListenerTarget, Resource, ResourceUpdate, ResourceUUID } from "@src/types/index.js";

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
            backend_component_hidden: getValueFromTarget("backend_component_hidden", target, "boolean") ?? false,
            // empty: no group, the resource is an entry of the navigation of its own
            backend_component_type: (getValueFromTarget<string | null>("backend_component_type", target, "string") || null) as Resource["backend_component_type"],
            // only offered on the blank template - left out it stays as it is
            revision: target.some(item => item.attributes.name === "revision")
                ? getValueFromTarget<boolean | null>("revision", target, "boolean") ?? null
                : null,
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
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the resource: {error}", { error })
        );
    }
}

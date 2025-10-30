import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID, SharedTemplateUpdate } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
    resource_alias: ResourceIdentifier;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid, resource_alias } = options;
        const sharedData: SharedTemplateUpdate = {
            uuid,
            slug: getValueFromTarget("slug", target, "string"),
            page_uuid: getValueFromTarget("page_uuid", target, "string"),
            sitemap_exclude: getValueFromTarget("sitemap_exclude", target, "boolean"),
            active: getValueFromTarget("active", target, "boolean"),
            updated_by
        };
        for (const item of target) {
            if (!item.attributes.name) {
                continue
            }
            if (item.attributes.name in sharedData) {
                continue
            }
            sharedData[item.attributes.name] = item.value;
        }
        await hook["shared/update"](sharedData, resource_alias);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Element erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Fehler bei der Aktualisierung des Elements: ${error}`
        );
        throw error;
    }
}

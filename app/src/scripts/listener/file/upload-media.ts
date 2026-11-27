import type { Context, FileMedia, ListenerTarget, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    type: string;
    resource: ResourceIdentifier;
    resource_alias: ResourceIdentifier;
    uuid: ResourceUUID;
    path: string;
    /** the selector of the popover the upload field is in (e.g. "#overlay-avatar-upload") - closed once the upload is done */
    overlay?: string;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        client.socket?.receive("media", async function (meta, buffer, data) {
            client.execute("updateProgress", meta.progress);
            if (meta.status !== "done") {
                return;
            }
            const { type, resource, resource_alias, uuid, path } = options;
            const { uuid: created_by } = session.getIssuer();
            const nameComponent = data.name.split(".");
            const fileData: FileMedia = {
                type,
                uuid,
                resource: resource_alias ?? resource,
                path,
                extension: nameComponent.at(-1),
                created_by
            };
            switch (type) {
                case "custom":
                    const nameCustom = getValueFromTarget("name", target, "string");
                    fileData.name =
                        nameCustom ?? nameComponent.slice(0, -1).join(".");
                    const resize = getValueFromTarget<boolean>("resize", target, "boolean");
                    fileData.resize = resize;
                    break;
            }
            await hook["file/media/create-file"](buffer, fileData);
            await client.refresh();
            client.execute("toggleOverlay", "#overlay-file-create", false);
            if (options.overlay) {
                client.execute("toggleOverlay", options.overlay, false);
            }
            client.execute("toggleLoadingOverlay", false);
            client.execute("toggleProgressOverlay", false);
        });
    } catch (error) {
        client.execute("toggleOverlay", "#overlay-file-create", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
    }
}

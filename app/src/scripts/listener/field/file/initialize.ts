import type { Context, Field, FileMedia, ListenerTarget, ResourceBase } from "@src/types/index.js";

type ListenerOptions = {
    resource: ResourceBase;
    field: Field;
    kind: "media" | "file";
}

interface ReceiveData extends Record<string,any> {
    name: string;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, hook, session } = utility;
    try {
        const { resource, field, kind } = options;
        client.socket?.receive(
            `field_${kind}`,
            async function (meta, buffer, data: ReceiveData) {
                client.execute("toggleLoadingOverlay", true);
                if (meta.progress === 1) {
                    client.execute("toggleProgressOverlay", true);
                }
                client.execute("updateProgress", meta.progress);
                if (meta.status !== "done") {
                    return;
                }
                const { uuid: created_by } = session.getIssuer();
                const extension = data.name.split(".").at(-1);
                if (!extension) {
                    throw "can not determine file extension"
                }
                const mediaData: FileMedia = {
                    type: field.code,
                    resource: field.resource,
                    uuid: resource.uuid,
                    extension,
                    created_by
                };
                if (kind === "media") {
                    mediaData.resize = true
                }
                const mediaOptions = {
                    skip_type_check: true,
                    source: "field"
                };
                await hook["file/media/create-file"](
                    buffer,
                    mediaData,
                    mediaOptions
                );
                await client.refresh();
                client.execute("toggleLoadingOverlay", false);
                client.execute("toggleProgressOverlay", false);
            }
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Import: ${error}`
        );
    }
}

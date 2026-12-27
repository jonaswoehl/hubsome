import type { Context, Field, FileMedia, ListenerTarget, ResourceBase } from "@src/types/index.js";

import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";

type ListenerOptions = {
    resource: ResourceBase;
    field: Field;
    kind: "media" | "file" | "multi_media";
}

interface ReceiveData extends Record<string,any> {
    name: string;
}

/**
 * what the file input of a `multi_media` field sends along with every image - its `data-transfer-*`
 * attributes (see `transferTarget` of the runtime)
 */
interface ReceiveDataMultiMedia extends ReceiveData {
    resource?: string;
    resourceUuid?: string;
    field?: string;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, hook, session, locale } = utility;
    try {
        const { resource, field, kind } = options;
        if (kind === "multi_media") {
            // the field and the item are read from every transfer rather than from the options: the
            // socket keeps only the first of several identical receive callbacks of a client, which
            // would store every image in the field that was initialized first
            client.socket?.receive(
                "field_multi_media",
                async function (meta, buffer, data: ReceiveDataMultiMedia) {
                    try {
                        client.execute("toggleLoadingOverlay", true);
                        if (meta.progress === 1) {
                            client.execute("toggleProgressOverlay", true);
                        }
                        client.execute("updateProgress", meta.progress);
                        if (meta.status !== "done") {
                            return;
                        }
                        const extension = data.name.split(".").at(-1);
                        if (!extension) {
                            throw "can not determine file extension"
                        }
                        if (!data.resource || !data.resourceUuid || !data.field) {
                            throw "missing field of the image"
                        }
                        // the browser names the item, so it is checked here and not with the listener
                        if (!isBackendPageAllowed(session.getIssuer().uuid, data.resource, "update")) {
                            throw `the role of the user does not allow to change the resource ${data.resource}`;
                        }
                        await hook["field/multi-media/create"](buffer, {
                            resource: data.resource,
                            resource_uuid: data.resourceUuid,
                            code: data.field,
                            extension,
                            created_by: session.getIssuer().uuid
                        });
                        await client.refresh();
                        client.execute("toggleLoadingOverlay", false);
                        client.execute("toggleProgressOverlay", false);
                    } catch (error) {
                        client.execute("toggleLoadingOverlay", false);
                        client.execute("toggleProgressOverlay", false);
                        client.execute(
                            "displayStatusOverlay",
                            "#overlay-status-error",
                            locale.translate("Error while uploading: {error}", { error })
                        );
                    }
                }
            );
            return;
        }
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
            locale.translate("Error during the import: {error}", { error })
        );
    }
}

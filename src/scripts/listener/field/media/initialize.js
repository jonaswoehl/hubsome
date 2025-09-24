/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook, session, setTempValue, clearTempValue } = utility;
    try {
        const { resource, field } = options;
        client.socket.receive(
            "field_media",
            async function (meta, buffer, data) {
                client.execute("toggleLoadingOverlay", true);
                if (meta.progress === 1) {
                    client.execute("toggleProgressOverlay", true);
                }
                client.execute("updateProgress", meta.progress);
                if (meta.status !== "done") {
                    return;
                }
                const { uuid: created_by } = session.getIssuer();
                const mediaData = {
                    type: field.code,
                    resource: field.resource,
                    uuid: resource.uuid,
                    extension: data.name.split(".").at(-1),
                    resize: true,
                    created_by
                };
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

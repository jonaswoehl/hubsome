/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        client.socket.receive("media", async function (meta, buffer, data) {
            client.execute("updateProgress", meta.progress);
            if (meta.status !== "done") {
                return;
            }
            const { type, resource, resource_alias, uuid, path } = options;
            const { uuid: created_by } = session.getIssuer();
            const nameComponent = data.name.split(".");
            const fileData = {
                type,
                uuid,
                resource: resource_alias ?? resource,
                path,
                extension: nameComponent.at(-1),
                created_by
            };
            switch (type) {
                case "custom":
                    const { value: nameCustom } = target.find(function (item) {
                        return item.attributes.name === "name";
                    });
                    fileData.name =
                        nameCustom ?? nameComponent.slice(0, -1).join(".");
                    const { value: resize } = target.find(function (item) {
                        return item.attributes.name === "resize";
                    });
                    fileData.resize = resize;
                    break;
            }
            await hook["file/media/create-file"](buffer, fileData);
            await client.refresh();
            client.execute("toggleOverlay", "#overlay-file-create", false);
            client.execute("toggleLoadingOverlay", false);
            client.execute("toggleProgressOverlay", false);
        });
    } catch (error) {
        client.execute("toggleOverlay", "#overlay-file-create", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
    }
}

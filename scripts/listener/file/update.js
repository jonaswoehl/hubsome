/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        let isTransfer = false;
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        const { file: fileData } = options;
        const { value: nameCustom } = target.find(function (item) {
            return item.attributes.name === "name";
        });
        fileData.name = nameCustom ?? fileData.name;
        const { uuid: updated_by } = session.getIssuer();
        fileData.updated_by = updated_by;
        fileData.field = [];
        fileData.tag = [];
        fileData.policy = [];
        for (const item of target) {
            switch (item.attributes.name) {
                case "tag_internal":
                case "tag_external":
                case "tag":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            fileData.tag.push(uuid);
                        }
                    }
                    break;
                case "policy":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            fileData.policy.push(uuid);
                        }
                    }
                    break;
                default:
                    if (item.attributes.name in fileData) {
                        fileData[item.attributes.name] = item.value;
                        continue;
                    }
                    fileData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        client.socket.receive(
            "file",
            async function (meta, buffer, data) {
                isTransfer = true;
                client.execute("updateProgress", meta.progress);
                if (meta.status !== "done") {
                    return;
                }
                const nameComponent = data.name.split(".");
                fileData.extension = nameComponent.at(-1);
                await hook["file/shared/replace"](buffer, fileData);
                refreshClient();
            },
            { output: "stream" }
        );
        await hook["file/shared/update"](fileData);
        if (!isTransfer) {
            refreshClient();
        }
        async function refreshClient() {
            await client.refresh();
            client.execute("toggleOverlay", "#overlay-file-update", false);
            client.execute("toggleLoadingOverlay", false);
            client.execute("toggleProgressOverlay", false);
        }
    } catch (error) {
        console.trace(error);
        client.execute("toggleOverlay", "#overlay-file-update", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der Datei: ${error}`
        );
    }
}

import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    try {
        const { client, session } = utility;
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        client.socket.receive("media", async function (meta, buffer, data) {
            client.execute("updateProgress", meta.progress);
            if (meta.status !== "done") {
                return
            }
            const { type, resource, uuid } = options;
            const { uuid: created_by } = session.getIssuer();
            const [ name, extension ] = data.name.split(".");
            const fileData = {
                type,
                uuid,
                resource,
                name,
                extension,
                created_by
            }
            await hook["file/media/createFile"](buffer, fileData);
            await client.refresh();
            client.execute("toggleOverlay", "#overlay-file-create", false);
            client.execute("toggleLoadingOverlay", false);
            client.execute("toggleProgressOverlay", false);
        })
    } catch(error) {
        console.log(error)
    }
}
import { refreshBrowser, tracePath } from "./navigate-browser.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, getValue, session, setTempValue, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        client.socket.receive(
            "file",
            async function (meta, buffer, data) {
                client.execute("updateProgress", meta.progress);
                if (meta.status !== "done") {
                    return;
                }
                const { uuid: created_by } = session.getIssuer();
                const connection = getValue("connection");
                const { value: nameCustom } = target.find(function (item) {
                    return item.attributes.name === "name";
                });
                const nameComponent = data.name.split(".");
                const fileData = {
                    name: nameCustom ?? nameComponent.slice(0, -1).join("."),
                    extension: nameComponent.at(-1),
                    path: connection.request.query.path,
                    created_by
                };
                const fileCreated = await hook["file/file/create-file"](
                    buffer,
                    fileData
                );
                await refreshBrowser(
                    client,
                    setTempValue,
                    ".file-browser",
                    tracePath(fileCreated),
                    fileData.path
                );
                client.execute("toggleOverlay", "#overlay-file-create", false);
                client.execute("toggleLoadingOverlay", false);
                client.execute("toggleProgressOverlay", false);
            },
            { output: "stream" }
        );
    } catch (error) {
        client.execute("toggleOverlay", "#overlay-file-create", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Upload der Datei: ${error}`
        );
    }
}

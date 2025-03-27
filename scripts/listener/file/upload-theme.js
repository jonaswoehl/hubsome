/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, getValue, session, setTempValue, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        client.socket.receive(
            "theme",
            async function (meta, buffer, data) {
                client.execute("updateProgress", meta.progress);
                if (meta.status !== "done") {
                    return;
                }
                const { uuid: created_by } = session.getIssuer();
                await hook["file/theme/create"](buffer, created_by);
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
            `Fehler beim Upload des Themes: ${error}`
        );
    }
}

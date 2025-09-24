import { refreshBrowser, tracePath } from "./navigate-browser.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utitlity) {
    const { client, setTempValue, getValue, session, hook } = utitlity;
    try {
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        const connection = getValue("connection");
        const { uuid: created_by } = session.getIssuer();
        const fileData = {
            name: undefined,
            path: connection.request.query.path,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in fileData === false) {
                continue;
            }
            fileData[item.attributes.name] = item.value;
        }
        const directoryData =
            await hook["file/file/create-directory"](fileData);
        await refreshBrowser(
            client,
            setTempValue,
            ".file-browser",
            tracePath(directoryData),
            fileData.path
        );
        client.execute("toggleOverlay", "#overlay-directory-create", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
    } catch (error) {
        client.execute("toggleOverlay", "#overlay-directory-create", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Ordners: ${error}`
        );
        throw error;
    }
}

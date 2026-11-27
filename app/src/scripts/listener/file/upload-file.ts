import type { Context, FileInsert, ListenerTarget } from "@src/types/index.js";
import { refreshBrowser, tracePath } from "./navigate-browser.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, getValue, session, setTempValue, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        client.socket?.receive(
            "file",
            async function (meta, buffer, data) {
                client.execute("updateProgress", meta.progress);
                if (meta.status !== "done") {
                    return;
                }
                const { uuid: created_by } = session.getIssuer();
                const connection = getValue("connection");
                const nameCustom = getValueFromTarget("name", target, "string");
                const nameComponent = data.name.split(".");
                const fileData: FileInsert = {
                    name: nameCustom ?? nameComponent.slice(0, -1).join("."),
                    extension: nameComponent.at(-1),
                    path: connection.request.query.path,
                    kind: "file",
                    type: "file",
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
                    // the trace of the folder shown - the new item lies within it
            tracePath(fileCreated).slice(0, -1),
                    fileData.path
                );
                client.execute("toggleOverlay", "#overlay-file-create", false);
                client.execute("toggleLoadingOverlay", false);
                client.execute("toggleProgressOverlay", false);
            }
        );
    } catch (error) {
        client.execute("toggleOverlay", "#overlay-file-create", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while uploading the file: {error}", { error })
        );
    }
}

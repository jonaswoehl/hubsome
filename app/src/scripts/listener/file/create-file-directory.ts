import type { Context, FileInsert, ListenerTarget } from "@src/types/index.js";
import { refreshBrowser, tracePath } from "./navigate-browser.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utitlity: Context) {
    const { client, setTempValue, getValue, session, hook, getValueFromTarget, locale } = utitlity;
    try {
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        const connection = getValue("connection");
        const { uuid: created_by } = session.getIssuer();
        const fileData: FileInsert = {
            name: getValueFromTarget("name", target, "string"),
            path: connection.request.query.path,
            kind: "file",
            type: "directory",
            created_by
        };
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
            locale.translate("Error while creating the folder: {error}", { error })
        );
        throw error;
    }
}

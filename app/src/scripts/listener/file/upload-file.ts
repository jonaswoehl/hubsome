import type { Context, File, FileInsert, ListenerTarget } from "@src/types/index.js";
import { getBackgroundJobDetail } from "@src/scripts/core/background_job/runner.js";
import core from "@src/scripts/core/index.js";
import { isUploaded, processUpload } from "@src/scripts/file/upload.js";
import { refreshBrowser, tracePath } from "./navigate-browser.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, getValue, session, setTempValue, getValueFromTarget, locale } = utility;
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
                // the transfer is over - what follows runs in the background, and tells itself when it fails
                client.execute("toggleProgressOverlay", false);
                const backgroundJob = await processUpload(buffer, data.name, { kind: "file", data: fileData }, created_by);
                const uuid = backgroundJob && isUploaded(backgroundJob) ? (await getBackgroundJobDetail(backgroundJob.uuid))?.result.at(0) : null;
                const fileCreated = core.cache.core.get<File>("file")?.find(item => item.uuid === uuid);
                if (fileCreated) {
                    await refreshBrowser(
                        client,
                        setTempValue,
                        ".file-browser",
                        // the trace of the folder shown - the new item lies within it
                        tracePath(fileCreated).slice(0, -1),
                        fileData.path
                    );
                }
                client.execute("toggleOverlay", "#overlay-file-create", false);
                client.execute("toggleLoadingOverlay", false);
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

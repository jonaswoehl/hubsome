import type { Context, ListenerTarget } from "@src/types/index.js";

import { processUpload } from "@src/scripts/file/upload.js";

export default async function (target: ListenerTarget, options: Record<string,any>, utility: Context) {
    const { client, session, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        client.socket?.receive(
            "theme",
            async function (meta, buffer, data) {
                client.execute("updateProgress", meta.progress);
                if (meta.status !== "done") {
                    return;
                }
                const { uuid: created_by } = session.getIssuer();
                // the transfer is over - what follows runs in the background, and tells itself when it fails
                client.execute("toggleProgressOverlay", false);
                await processUpload(buffer, data.name, { kind: "theme", data: { created_by } }, created_by);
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
            locale.translate("Error while uploading the theme: {error}", { error })
        );
    }
}

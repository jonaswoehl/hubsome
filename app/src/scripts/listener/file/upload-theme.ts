import type { Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget, options: Record<string,any>, utility: Context) {
    const { client, getValue, session, setTempValue, hook, locale } = utility;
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
                await hook["file/theme/create"](buffer, created_by);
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
            locale.translate("Error while uploading the theme: {error}", { error })
        );
    }
}

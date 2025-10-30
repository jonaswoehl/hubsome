import type { Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget, options: Record<string,any>, utility: Context) {
    const { client, hook, session, setTempValue, clearTempValue } = utility;
    try {
        client.socket?.receive(
            "backup_restore_initialize",
            async function (meta, buffer, data) {
                client.execute("toggleLoadingOverlay", true);
                if (meta.progress === 1) {
                    client.execute("toggleLoadingOverlay", true);
                    client.execute("toggleProgressOverlay", true);
                }
                client.execute("updateProgress", meta.progress);
                if (meta.status !== "done") {
                    return;
                }
                const backupData = JSON.parse(buffer.toString());
                const resources = Object.keys(backupData.data).filter(
                    function (item) {
                        return !["resource_has_resource", "field"].includes(
                            item
                        );
                    }
                );
                setTempValue("backup_validation", {
                    backup: backupData,
                    resource: resources
                });
                await client.refresh("#overlay-backup-restore");
                client.execute("toggleLoadingOverlay", false);
                client.execute("toggleProgressOverlay", false);
            }
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Import: ${error}`
        );
    }
}

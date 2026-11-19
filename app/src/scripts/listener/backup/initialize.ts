import type { BackupDataset, Context, ListenerTarget } from "@src/types/index.js";
import { getBackupKeyMissing } from "@src/scripts/hook/backup/key.js";
export const tablesToSkip = ["resource", "resource_has_resource", "field", "session"];

export default async function (target: ListenerTarget, options: Record<string,any>, utility: Context) {
    const { client,setTempValue, locale } = utility;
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
                const backupData: BackupDataset = JSON.parse(buffer.toString());
                const resources = Object.keys(backupData.data).filter(item => !tablesToSkip.includes(item));
                setTempValue("backup_validation", {
                    backup: backupData,
                    resource: resources,
                    // the keys its encrypted values need and this instance lacks - the passphrase brings them, if
                    // the backup was downloaded with one
                    key_missing: getBackupKeyMissing(backupData),
                    key_wrapped: Boolean(backupData.meta?.key_wrapped),
                    // a backup from before the keyring - its encrypted values are in the former format
                    key_legacy: !Array.isArray(backupData.meta?.key)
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
            locale.translate("Error during the import: {error}", { error })
        );
    }
}

import type { BackupInsert, Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, hook, session, getValueFromTarget } = utility;
    try {
        const { uuid: created_by } = session.getIssuer();
        const backupData: BackupInsert = {
            name: getValueFromTarget("name", target, "string"),
            created_by,
            file_uuid: ""
        };
        await hook["backup/create"](backupData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Backup ${backupData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-backup-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Backups: ${error}`
        );
    }
}

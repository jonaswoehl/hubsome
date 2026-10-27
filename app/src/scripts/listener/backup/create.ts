import type { BackupInsert, Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, hook, session, getValueFromTarget, locale } = utility;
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
            locale.translate("Backup {name} created successfully.", { name: backupData.name })
        );
        client.execute("toggleOverlay", "#overlay-backup-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the backup: {error}", { error })
        );
    }
}

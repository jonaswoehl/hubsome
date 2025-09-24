/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook, session } = utility;
    try {
        const { uuid: created_by } = session.getIssuer();
        const backupData = {
            name: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in backupData === false) {
                continue;
            }
            backupData[item.attributes.name] = item.value;
        }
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

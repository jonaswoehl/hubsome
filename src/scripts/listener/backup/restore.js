/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook, setTempValue, clearTempValue } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const backupData = options.backup;
        const backupOptions = {
            behavior: "merge",
            clear_timestamp: false,
            ignore_unknown_fields: false
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "behavior":
                case "clear_timestamp":
                case "ignore_unknown_fields":
                    backupOptions[item.attributes.name] = item.value;
                    break;
                default:
                    const regexAttributeName = /^resource_/;
                    if (
                        item.attributes.type === "checkbox" &&
                        regexAttributeName.test(item.attributes.name)
                    ) {
                        const currentResource = item.attributes.name.replace(
                            regexAttributeName,
                            ""
                        );
                        if (currentResource in backupData.data === false) {
                            throw `provided backup data and selected resource not matching at resource ${currentResource}`;
                        }
                        if (item.value === false) {
                            backupData.modified = true;
                            delete backupData.data[currentResource];
                        }
                    }
                    break;
            }
        }
        await hook["backup/restore"](backupData, backupOptions);
        let restoredResources = 0;
        let restoredItems = 0;
        for (const key in backupData.data) {
            switch (key) {
                case "resource_has_resource":
                case "field":
                    continue;
            }
            restoredResources++;
            restoredItems = restoredItems + backupData.data[key]?.length ?? 0;
        }
        clearTempValue("backup_validation");
        setTempValue("backup_restored", {
            options: backupOptions,
            resources: restoredResources,
            items: restoredItems
        });
        await client.refresh("#overlay-backup-restore");
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", error);
    }
}

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import type { BackupDataset, FieldRaw, ResourceRaw } from "@src/types/index.js";

export default async function (
    backupData: BackupDataset,
    options?: {
        /** if properties are present in the backup that originate from fields, these fields are not created, which leads to loss of information; defaults to false */
        ignore_unknown_fields?: boolean;
        /** how existing datasets of each resource are handled; defaults to merge */
        behavior?: "overwrite" | "merge";
        /** wether or not the timestampts created_at and updated_at are set to the date of restoring the backup; defaults to false */
        clear_timestamp?: boolean;
    }
): Promise<void> {
    const currentTables = await database.setup.utility.getTableAll();
    for (const [key, value] of Object.entries(backupData.data)) {
        const tableExists = currentTables.includes(key);
        switch (key) {
            // skip functional database tables
            case "resource_has_resource":
            case "field":
                break;
            default:
                switch (options?.behavior) {
                    case "overwrite":
                        if (tableExists) {
                            await database.shared.all.clear(key);
                        }
                        break;
                    case "merge":
                    default:
                        break;
                }
                // skip undefined or empty resources
                if (!value || !Array.isArray(value)) {
                    continue;
                }
                // if a resource with custom fields is restored, the user can choose between creating the missing fields or only importing the available/default properties
                switch (options?.ignore_unknown_fields) {
                    case true:
                        break;
                    case false:
                    default:
                        try {
                            switch (options?.behavior) {
                                case "overwrite":
                                    // delete unused fields when resource gets reset
                                    const fieldAll =
                                        await database.field.all.getByResource(
                                            key
                                        );
                                    if (!fieldAll) {
                                        break;
                                    }
                                    for (const { uuid } of fieldAll) {
                                        await hook["field/delete"](uuid);
                                    }
                                    break;
                                case "merge":
                                default:
                                    break;
                            }
                            if (!tableExists) {
                                const resource: ResourceRaw = backupData.data.resource?.find((item: ResourceRaw) => item.code === key);
                                if (!resource) {
                                    throw "can not find resource"
                                }
                                const created = await hook["resource/create"]({
                                    code: resource.code,
                                    name: resource.name,
                                    template: resource.template,
                                    backend_component_hidden: resource.backend_component_hidden,
                                    backend_component_type: resource.backend_component_type,
                                    description: resource.description,
                                    identifier: resource.identifier,
                                    uuid: resource.uuid,
                                    created_by: "backup_restore"
                                });
                            }
                            for (const item of backupData.data.field?.filter((item: FieldRaw) => item.resource === key) as FieldRaw[] ?? []) {
                                await hook["field/create"](item);
                            }
                        } catch (error) {
                            console.log(error)
                        }
                        break;
                }
                for (const item of value) {
                    switch (options?.clear_timestamp) {
                        case true:
                            item.created_at = new Date();
                            item.updated_at = new Date();
                            break;
                    }
                    // avoid unique index conflicts
                    delete item.id;
                    item.created_by = "backup_restore";
                    await database.shared.data.insert(
                        key,
                        item,
                        options?.ignore_unknown_fields
                    );
                }
                // may contain references to missing resources, should be cleaned up on initialize
                for (const element of backupData.data.resource_has_resource?.filter(item => item.source_resource === key) ?? []) {
                    await database.shared.data.insert(
                        "resource_has_resource",
                        element
                    );
                }
                break;
        }
    }
    await core.cache.core.initialize();
    await core.cache.session.rebuild();
}

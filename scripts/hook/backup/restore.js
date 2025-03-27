import { clear } from "../../database/shared/all.js";
import { insert } from "../../database/shared/data.js";
import { initialize } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { getByResource } from "../../database/field/all.js";
import hookFieldCreate from "../field/create.js";
import hookFieldDelete from "../field/delete.js";
const database = {
    field: {
        all: {
            getByResource
        }
    },
    shared: {
        all: {
            clear
        },
        data: {
            insert
        }
    }
};

const hook = {
    "field/create": hookFieldCreate,
    "field/delete": hookFieldDelete
};

/**
 *
 * @param {import("@hubsome/types").Backup} backupData
 * @param {object} [options]
 * @param {boolean} [options.ignore_unknown_fields] if properties are present in the backup that originate from fields, these fields are not created, which leads to loss of information; defaults to false
 * @param {"overwrite" | "merge"} [options.behavior] how existing datasets of each resource are handled; defaults to merge
 * @param {boolean} [options.clear_timestamp] wether or not the timestampts created_at and updated_at are set to the date of restoring the backup; defaults to false
 * @returns {Promise<void>}
 */
export default async function (backupData, options) {
    for (const [key, value] of Object.entries(backupData.data)) {
        switch (key) {
            // skip functional database tables
            case "resource_has_resource":
            case "field":
                break;
            default:
                switch (options?.behavior) {
                    case "overwrite":
                        await database.shared.all.clear(key);
                        break;
                    case "merge":
                    default:
                        break;
                }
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
                            for (const item of backupData.data.field?.filter(
                                function (item) {
                                    return item.resource === key;
                                }
                            ) ?? []) {
                                await hook["field/create"](item);
                            }
                        } catch (error) {}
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
                for (const element of backupData.data.resource_has_resource?.filter(
                    function (item) {
                        return item.source_resource === key;
                    }
                ) ?? []) {
                    await database.shared.data.insert(
                        "resource_has_resource",
                        element
                    );
                }
                break;
        }
    }
    await initialize();
    await rebuild();
}

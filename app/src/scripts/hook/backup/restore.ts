import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { addLocaleColumn } from "@src/scripts/database/locale/data.js";
import hook from "@src/scripts/hook/index.js";
import { recordEvent } from "@src/scripts/hook/event/shared.js";
import type { BackupDataset, CountryRaw, DatabaseTableDefinition, FieldRaw, ResourceRaw } from "@src/types/index.js";
import shared from "@src/scripts/shared/index.js";
import * as issuer from "@src/scripts/database/setup/issuer.js";
import { reencryptEncrypted } from "@src/scripts/database/setup/encrypted.js";
import { connect } from "@src/scripts/database/setup/connection.js";
import { migrationTable, runMigrationsAutomatic } from "@src/scripts/database/setup/migration.js";
import { decodeBinary } from "./create.js";
import { getBackupKeyMissing, importBackupKeys } from "./key.js";

/**
 * the columns an update of hubsome renamed since a backup was made, as `{ old: new }` - a custom resource has the ones of
 * its template
 */
function getColumnRenamed(key: string, backupData: BackupDataset): Record<string, string> {
    const resource = core.cache.core.get<ResourceRaw>("resource")?.find(item => item.code === key)
        ?? backupData.data.resource?.find((item: ResourceRaw) => item.code === key);
    const definition = database as unknown as Record<string, { setup?: DatabaseTableDefinition } | undefined>;
    return (definition[key] ?? definition[resource?.template ?? ""])?.setup?.columnRenamed ?? {};
}

export default async function (
    backupData: BackupDataset,
    options?: {
        /** if properties are present in the backup that originate from fields, these fields are not created, which leads to loss of information; defaults to false */
        ignore_unknown_fields?: boolean;
        /** how existing datasets of each resource are handled; defaults to merge */
        mode?: "overwrite" | "merge";
        /** wether or not the timestampts created_at and updated_at are set to the date of restoring the backup; defaults to false */
        clear_timestamp?: boolean;
        /** the passphrase the backup was downloaded with - needed if its keys are not in the keyring */
        passphrase?: string | null;
    }
): Promise<void> {
    // before anything is written: without its keys, the encrypted values of the backup could not be read
    await importBackupKeys(backupData, options?.passphrase);
    const keyMissing = getBackupKeyMissing(backupData);
    if (keyMissing.length > 0) {
        throw `the backup needs the key(s) ${keyMissing.join(", ")}, which are not in the keyring - download it with a passphrase on the instance it comes from`;
    }

    const currentTables = await database.setup.utility.getTableAll();
    /** how many records of each resource were inserted - for the event of the restore */
    const restored: Record<string, number> = {};

    for (const [key, value] of Object.entries(backupData.data)) {
        // resource specific pre-processing
        switch (key) {
            case "locale":
                // create locale columns in advance to prevent database.shared.data.insert() to fail on locales
                if (backupData.data.setting && backupData.data.country) {
                    for (const item of backupData.data.setting.find(item => item.type === "language")?.data.available ?? []) {
                        const countryData = backupData.data.country.find((country: CountryRaw) => country.uuid === item);
                        if (!countryData) {
                            console.log(`can not find country with uuid ${item}`)
                            continue
                        }
                        try {
                            await addLocaleColumn(countryData.locale)
                        } catch(error) {
                            console.log(error)
                        }
                    }
                }
                break;
        }
        const tableExists = currentTables.includes(key);
        switch (key) {
            // skip functional database tables
            case "resource_has_resource":
            case "field":
            case migrationTable:
                break;
            default:
                switch (options?.mode) {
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
                            switch (options?.mode) {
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
                                const resource = backupData.data.resource?.find((item: ResourceRaw) => item.code === key);
                                if (!resource) {
                                    throw "can not find resource"
                                }
                                await hook["resource/create"]({
                                    code: resource.code,
                                    name: resource.name,
                                    template: resource.template,
                                    backend_component_hidden: resource.backend_component_hidden,
                                    backend_component_type: resource.backend_component_type,
                                    revision: resource.revision ?? false,
                                    description: resource.description,
                                    identifier: resource.identifier,
                                    uuid: resource.uuid,
                                    created_by: "backup_restore"
                                });
                            }
                            for (const item of backupData.data.field?.filter((item: FieldRaw) => item.resource === key) as FieldRaw[] ?? []) {
                                await hook["field/create"]({
                                    ...item,
                                    // the backup holds the row as stored - the options as the text of their json
                                    source_option: typeof item.source_option === "string" ? JSON.parse(item.source_option) : item.source_option
                                }, {
                                    // its id was valid when it was saved - a rule made stricter since must not drop the field
                                    identifier_unchecked: true
                                });
                            }
                        } catch (error) {
                            console.log(error)
                        }
                        break;
                }
                restored[key] = 0;
                const columnRenamed = Object.entries(getColumnRenamed(key, backupData));
                for (const item of value) {
                    switch (options?.clear_timestamp) {
                        case true:
                            // not all resources have created_at and updated_at columns (e.g. country)
                            for (const property of ["created_at", "updated_at"]) {
                                if (!(property in item)) {
                                    continue
                                }
                                item[property] = new Date();
                            }
                            break;
                    }
                    decodeBinary(item);
                    for (const [nameOld, nameNew] of columnRenamed) {
                        if (!(nameOld in item) || nameNew in item) {
                            continue;
                        }
                        item[nameNew] = item[nameOld];
                        delete item[nameOld];
                    }
                    // avoid unique index conflicts
                    delete item.id;
                    try {
                        await database.shared.data.insert(
                            key,
                            item,
                            options?.ignore_unknown_fields
                        );
                        restored[key]++;
                    } catch(error) {
                        console.log(error)
                    }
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
    // the values of the backup are encrypted with its keys - from now on with the one of this instance
    await reencryptEncrypted();
    // the backup may come from a version before a migration - the automatic ones run again, they are safe to repeat
    const client = await connect();
    try {
        await runMigrationsAutomatic(client, { again: true });
    } finally {
        client.release();
    }
    // a backup from before the issuer resource was kept: a record may have been inserted before the user who created it
    await issuer.ensure();
    await core.cache.core.initialize();
    await core.cache.session.rebuild();
    // at the end, as `overwrite` empties the events as well. the backup comes as a file, which names no record - the
    // uuid is the one of this restore
    await recordEvent({
        resource: "backup",
        resource_uuid: shared.uuid.create(),
        event: "restore",
        data: {
            backup_created_at: backupData.meta?.created_at ?? null,
            mode: options?.mode ?? "merge",
            clear_timestamp: options?.clear_timestamp ?? false,
            ignore_unknown_fields: options?.ignore_unknown_fields ?? false,
            restored: Object.fromEntries(Object.entries(restored).filter(([, count]) => count > 0))
        }
    });
}

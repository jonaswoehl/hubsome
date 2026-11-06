import type { FileRaw, ResourceUUID, SettingCoreImage } from "@types";
import type { FormatEnum } from "sharp";

import path from "path";
import fs from "fs/promises";

import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import file from "@src/scripts/file/index.js";

/**
 * regenerates the resized versions (e.g. "s", "m", "l") of every existing media original to match the given (newly configured) media sizes  
 * version files that are no longer part of the definition are removed, version files for size names that are still part of the definition are recreated at their (potentially changed) resolution  
 * non-resized version files (e.g. the full resolution webp conversion) are left untouched
 */
export async function migrateSize(
    sizeNew: SettingCoreImage["size"],
    updatedBy: ResourceUUID
): Promise<void> {
    const mediaAll = await database.file.all.getByKind("media");
    if (!mediaAll) {
        return;
    }
    const mediaOriginal = mediaAll.filter((item) => item.config?.original === true);
    let index = 0;
    for (const item of mediaOriginal) {
        index++;
        try {
            await migrateSizeItem(item, sizeNew, updatedBy);
        } catch (error) {
            console.trace(
                `can not migrate media sizes for file ${item.uuid} (${index}/${mediaOriginal.length})`,
                error
            );
        }
    }
}

/**
 * 
 */
async function migrateSizeItem(
    originalData: FileRaw,
    sizeNew: SettingCoreImage["size"],
    updatedBy: ResourceUUID
): Promise<void> {
    const versionUuid = await database.resource_has_resource.all.getBySourceResourceAndCode(
        "file",
        originalData.uuid,
        "version"
    );
    const versionData: FileRaw[] = [];
    if (versionUuid) {
        for (const uuid of versionUuid) {
            const versionItem = await database.file.data.get(uuid);
            if (versionItem) {
                versionData.push(versionItem);
            }
        }
    }

    // the resized ("sized") variants carry a "<name>_<size-name>" filename and store their dimensions;
    // every other version (e.g. the full resolution webp conversion) is not affected by the size definition
    const sizeVersionData = versionData.filter((item) => item.name !== originalData.name && item.config?.width !== undefined);
    const keptVersionData = versionData.filter((item) => !sizeVersionData.includes(item));

    const pathAbsoluteOriginal = file.utility.makePathAbsolute(
        file.utility.createPathRelative(originalData),
        "media"
    );
    const buffer = await fs.readFile(pathAbsoluteOriginal);

    for (const item of sizeVersionData) {
        const pathAbsolute = file.utility.makePathAbsolute(
            file.utility.createPathRelative(item),
            "media"
        );
        try {
            await fs.rm(pathAbsolute);
        } catch (error) {
            console.trace(`can not remove outdated media version file ${pathAbsolute}`, error);
        }
        await database.file.data.remove(item.uuid);
    }

    const uuidCreated: ResourceUUID[] = [];
    for (const convertExtension of config.file.media.convert) {
        for (const size of sizeNew) {
            if (!size.width) {
                throw `no width defined for size "${size.name}"`;
            }
            const fileName = file.utility.createMediaName(originalData.name, size.name);
            const pathAbsolute = file.utility.makePathAbsolute(
                path.join(originalData.path, `${fileName}.${convertExtension}`),
                "media"
            );
            const bufferResize = await file.image.resize(
                buffer,
                originalData.extension as keyof FormatEnum,
                convertExtension,
                size.width
            );
            await file.system.writeFile(bufferResize, pathAbsolute);
            const stat = await fs.stat(pathAbsolute);
            const { width, height } = await file.image.getDimensions(bufferResize);
            if (!width || !height) {
                throw "can not determine image dimensions";
            }
            const uuid = shared.uuid.create();
            await database.file.data.create({
                uuid,
                name: fileName,
                kind: "media",
                type: "file",
                path: originalData.path,
                extension: convertExtension,
                size: stat.size,
                config: {
                    hidden: true,
                    width,
                    height
                },
                created_at: stat.ctime,
                created_by: updatedBy
            });
            uuidCreated.push(uuid);
        }
    }

    await database.resource_has_resource.all.update(
        "file",
        originalData.uuid,
        "version",
        [...keptVersionData.map((item) => item.uuid), ...uuidCreated].map((uuid) => {
            return {
                target_resource_uuid: uuid,
                target_resource: "file",
                config: null
            }
        })
    );
}

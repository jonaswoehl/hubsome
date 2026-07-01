import type { FileRaw, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { update } from "@src/scripts/database/resource_has_resource/all.js";

try {
    const media = await getMedia();
    const mediaOriginal = media.filter(function (item) {
        if (!item.config) {
            throw "no config found";
        }
        return item.config.original;
    });
    const uuidMap: Record<ResourceUUID, FileRaw[]> = {};
    for (const item of mediaOriginal) {
        const files = media
            .filter(function (file) {
                return (
                    file.path === item.path &&
                    file.uuid !== item.uuid &&
                    file.name.includes(item.name)
                );
            })
            .map(function (item) {
                return item;
            });
        uuidMap[item.uuid] = files;
    }

    for (const [key, value] of Object.entries(uuidMap)) {
        if (value.length === 0) {
            continue;
        }
        await update(
            "file",
            key,
            "version",
            value.map(function (item) {
                return {
                    target_resource_uuid: item.uuid,
                    target_resource: "file",
                    config: {
                        source: "import"
                    }
                };
            })
        );
    }
} catch (error) {
    console.trace(error);
}

/**
 * gets an array of all media files that were previously initialized via media-initalize
 */
async function getMedia(): Promise<FileRaw[]> {
    const result = await connection.query<FileRaw>(
        "SELECT * FROM file WHERE kind = $1 AND created_by = $2",
        ["media", "import"]
    );
    return result.rows;
}

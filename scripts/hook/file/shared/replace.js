import { get, replace } from "../../../database/file/data.js";
const database = {
    file: {
        data: {
            get,
            replace
        }
    }
};

import { remove, writeFile, generateThumbnail } from "../../../file/system.js";
import {
    getResourceDataFromPath,
    makePathAbsolute
} from "../../../file/utility.js";
const file = {
    system: {
        generateThumbnail,
        remove,
        writeFile
    },
    utility: {
        makePathAbsolute
    }
};
import path from "path";
import { promises as fs } from "fs";

import deleteForResource from "../media/delete-for-resource.js";
import { rebuild } from "../../../core/cache/session.js";
import {
    initializeResource,
    getResourceByKey,
    addResource,
    updateResource
} from "../../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        },
        session: {
            rebuild
        }
    }
};

import mediaCreateFile from "../media/create_file.js";
const hook = {
    "file/media/create-file": mediaCreateFile
};

/**
 *
 * @param {Buffer} buffer
 * @param {import("@hubsome/types").File} fileData
 * @returns {Promise<import("@hubsome/types").File>} the updated file dataset
 */
export default async function (buffer, fileData) {
    try {
        await file.system.remove(fileData.uuid);
        const pathAbsolute = file.utility.makePathAbsolute(
            path.join(fileData.path, `${fileData.name}.${fileData.extension}`),
            fileData.kind
        );
        switch (fileData.kind) {
            case "media":
                const {
                    media_type: mediaType,
                    resource,
                    uuid
                } = getResourceDataFromPath(fileData.path);
                const mediaData = {
                    ...fileData,
                    uuid,
                    type: mediaType,
                    resource,
                    resize: fileData.config?.resize?.original ?? false
                };
                await hook["file/media/create-file"](buffer, mediaData);
                break;
            case "file":
                await file.system.writeFile(buffer, pathAbsolute);
                const stat = await fs.stat(pathAbsolute);
                fileData.size = stat.size;
                await database.file.data.replace(fileData);
                const fileDataCreated = await database.file.data.get(
                    fileData.uuid
                );
                await deleteForResource("file", fileData.uuid);
                try {
                    const thumbNailUuids = await file.system.generateThumbnail(
                        buffer,
                        fileDataCreated
                    );
                    for (const uuid of thumbNailUuids ?? []) {
                        await addResource("file", uuid);
                    }
                } catch (error) {}
                await updateResource("file", fileData.uuid);
                break;
        }
        await initializeResource("file");
        await core.cache.session.rebuild();
        return core.cache.core.getResourceByKey(
            "file",
            "uuid",
            fileData.uuid,
            false
        );
    } catch (error) {
        throw error;
    }
}

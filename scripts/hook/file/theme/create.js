import { getConfig, validate, sanitize } from "../../../theme/update.js";
import { extract } from "../../../file/archive.js";
import { makePathAbsolute } from "../../../file/utility.js";
import { promises as fs } from "fs";
import { data as databaseFileData } from "../../../database/file/index.js";
import { data as databaseThemeData } from "../../../database/theme/index.js";
import { create as createUuid } from "../../../shared/uuid.js";

const database = {
    file: {
        data: databaseFileData
    },
    theme: {
        data: databaseThemeData
    }
};

import { rebuild } from "../../../core/cache/session.js";
import {
    initializeResource,
    getResourceByKey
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

/**
 *
 * @param {Buffer} buffer
 * @param {import("@hubsome/types").ResourceUUID} createdBy
 * @returns {Promise<import("@hubsome/types").Theme>}
 */
export default async function (buffer, createdBy) {
    try {
        const bufferSanitized = await sanitize(buffer);
        validate(bufferSanitized);
        const uuid = createUuid();
        const fileUuid = createUuid();
        const themeConfig = getConfig(bufferSanitized);
        const nameSanitized = themeConfig.information.name
            .toLowerCase()
            .replace(/\s/gm, "-");
        const themeData = {
            uuid,
            file_uuid: fileUuid,
            name: themeConfig.information.name,
            version: themeConfig.information.version,
            description: themeConfig.information.description,
            author: themeConfig.information.author,
            license: themeConfig.information.license,
            config: themeConfig,
            active: false,
            created_by: createdBy
        };
        const pathAbsolute = makePathAbsolute(nameSanitized, "theme");
        extract(bufferSanitized, pathAbsolute);
        const stat = await fs.stat(pathAbsolute);
        const fileData = {
            uuid: fileUuid,
            name: nameSanitized,
            kind: "theme",
            type: "directory",
            path: "/",
            size: stat.size,
            created_by: createdBy
        };
        await database.file.data.create(fileData);
        await database.theme.data.create(themeData);
        for (const resource of ["file", "theme"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("theme", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}

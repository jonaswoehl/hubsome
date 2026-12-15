import fs from "fs/promises";
import { create as createUuid } from "../../../shared/uuid.js";

import type { ResourceUUID, Theme } from "@types";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import file from "@src/scripts/file/index.js";
import theme from "@src/scripts/theme/index.js";

export default async function (
    buffer: Buffer,
    createdBy?: ResourceUUID | null
): Promise<Theme> {
    const bufferSanitized = await theme.update.sanitize(buffer);
    theme.update.validate(bufferSanitized);
    const uuid = createUuid();
    const fileUuid = createUuid();
    const themeConfig = theme.update.getConfig(bufferSanitized);
    theme.config.logIssues(themeConfig);
    const nameSanitized = theme.update.getDirectoryName(themeConfig);
    const pathAbsolute = file.utility.makePathAbsolute(nameSanitized, "theme");
    file.archive.extract(bufferSanitized, pathAbsolute);
    const stat = await fs.stat(pathAbsolute);
    await database.file.data.create({
        uuid: fileUuid,
        name: nameSanitized,
        kind: "theme",
        type: "directory",
        path: "/",
        size: stat.size,
        created_by: createdBy
    });
    await database.theme.data.create({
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
    });
    for (const resource of ["file", "theme"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("theme", "uuid", uuid);
}

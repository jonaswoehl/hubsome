import { get, remove } from "../../../database/file/data.js";
const database = {
    file: {
        data: {
            get,
            remove
        }
    }
}
import { promises as fs } from "fs";

import { createPathRelative, makePathAbsolute } from "../../../file/utility.js";

export default async function (fileUuid) {
    try {
        const fileData = await database.file.data.get(fileUuid);
        const pathRelative = createPathRelative(fileData);
        const pathAbsolute = makePathAbsolute(pathRelative, fileData.kind);
        switch (fileData.type) {
            case "file":
                await fs.rm(pathAbsolute)
                break;
            case "directory":
                await fs.rm(pathAbsolute, {
                    recursive: true
                })
                break;
        }
        await database.file.data.remove(fileData.uuid);
        return true
    } catch (error) {
        throw error
    }
}
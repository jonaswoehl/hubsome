import type { ResourceUUID } from "@types";

import AdmZip from "adm-zip";
import path from "path";

import database from "@src/scripts/database/index.js";
import file from "@src/scripts/file/index.js";

/**
 * converts file datasets into an array of file system paths
 */
export async function compile(fileUuid: ResourceUUID[]): Promise<
    {
        type: string;
        name: string;
        path: string;
    }[]
> {
    const filePath = [];
    for (const uuid of fileUuid) {
        const fileItemData = await database.file.data.get(uuid);
        if (!fileItemData) {
            throw `file with uuid ${uuid} not found`;
        }
        let { type, name, extension } = fileItemData;
        const pathRelative =
            type === "directory"
                ? path.join(fileItemData.path, name)
                : path.join(fileItemData.path, `${name}.${extension}`);
        if (extension) {
            name += `.${extension}`;
        }
        filePath.push({
            type,
            name,
            path: file.utility.makePathAbsolute(pathRelative, "file")
        });
    }
    return filePath;
}

/**
 * creates a zip buffer by given file datasets
 */
export async function create(
    fileUuid: ResourceUUID[],
    dataType: "buffer"
): Promise<Buffer> {
    const zip = new AdmZip();
    const pathAbsolute = await compile(fileUuid);
    switch (dataType) {
        case "buffer":
            for (const pathItem of pathAbsolute) {
                if (pathItem.type == "file") {
                    zip.addLocalFile(pathItem.path, "/");
                } else {
                    zip.addLocalFolder(pathItem.path, pathItem.name);
                }
            }
            return zip.toBuffer();
        default:
            throw `invalid data type ${dataType}`;
    }
}

/**
 * unpacks a zip archive to a given filepath
 */
export function extract(buffer: Buffer, targetPath: string) {
    const zip = new AdmZip(buffer);
    zip.extractAllTo(targetPath, false);
}

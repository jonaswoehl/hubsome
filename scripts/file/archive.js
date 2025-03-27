import AdmZip from "adm-zip";
import path from "path";

import * as fileDatabase from "../database/file/index.js";
const database = {
    file: fileDatabase
};
import * as utility from "./utility.js";
const file = {
    utility
};

/**
 * converts file datasets into an array of file system paths
 * @param {import("@hubsome/types").ResourceUUID[]} fileUuid
 * @returns {Promise<{type:string,name:string,path:string}[]>}
 */
async function compile(fileUuid) {
    const filePath = [];
    for (const uuid of fileUuid) {
        const fileItemData = await database.file.data.get(uuid);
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
 * @param {import("@hubsome/types").ResourceUUID[]} fileUuid
 * @param {"buffer"} dataType
 * @returns {Promise<Buffer>}
 */
async function create(fileUuid, dataType) {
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
 * @param {Buffer} buffer
 * @param {string} targetPath
 */
function extract(buffer, targetPath) {
    try {
        const zip = new AdmZip(buffer);
        zip.extractAllTo(targetPath, false);
    } catch (error) {
        throw error;
    }
}

export { compile, create, extract };

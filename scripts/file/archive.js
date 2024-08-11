import AdmZip from "adm-zip";
import path from "path";

import * as fileDatabase from "../database/file/index.js";
const database = {
    file: fileDatabase
};
import * as utility from "./utility.js";
const file = {
    utility
}

async function compile(fileData) {
    const filePath = [];
    for (const fileItem of fileData) {
        const fileItemData = await database.file.data.get(fileItem.uuid);
        let { type, name, extension } = fileItemData;
        const pathRelative = type === "directory" ? path.join(fileItemData.path, name) : path.join(fileItemData.path, `${name}.${extension}`);
        if (extension) {
            name += `.${extension}`
        }
        filePath.push({
            type,
            name,
            path: file.utility.makePathAbsolute(pathRelative, "file")
        });
    }
    return filePath
}

async function create(fileData, dataType) {
    const zip = new AdmZip();
    // get the absolute paths of all uuids inside the fileData array
    const pathAbsolute = await compile(fileData);
    switch (dataType) {
        case "buffer":
            for (const pathItem of pathAbsolute) {
                if (pathItem.type == "file") {
                    zip.addLocalFile(pathItem.path, "/")
                } else {
                    zip.addLocalFolder(pathItem.path, pathItem.name)
                }
            }
            return zip.toBuffer();
        default:
            break;
    }
}

function extract(buffer, targetPath) {
    try {
        const zip = new AdmZip(buffer);
        zip.extractAllTo(targetPath, false);
        return true
    } catch (error) {
        throw error
    }
}

export {
    compile,
    create,
    extract
}
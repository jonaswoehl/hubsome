import { get } from "../../../database/file/data.js";
import { extend } from "../../../database/file/shared.js";
const database = {
    file: {
        data: {
            get
        },
        shared: {
            extend
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} fileUuid
 * @returns {Promise<File[]>}
 */
export default async function (fileUuid) {
    try {
        const fileData = await database.file.data.get(fileUuid);
        await database.file.shared.extend(fileData);
        return fileData.version;
    } catch (error) {
        throw error;
    }
}

import { get } from "../../../database/file/data.js";
const database = {
    file: {
        data: {
            get
        }
    }
}

export default async function (fileUuid) {
    try {
        const fileData = await database.file.data.get(fileUuid);
        if (!fileData.config?.version || fileData.config?.version.length === 0) {
            return null
        }
        return fileData.config.version
    } catch(error) {
        throw error
    }
}
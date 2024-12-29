import * as file from "../file/index.js";
const database = {
    file: file,
};

/**
 * 
 * @param {import("@hubsome/types").Theme} themeData 
 * @returns {Promise<import("@hubsome/types").Theme>}
 */
async function extend(themeData) {
    themeData.config = themeData.config ? JSON.parse(themeData.config) : null;
    themeData.file =
        themeData.file_uuid !== null
            ? await database.file.data.get(themeData.file_uuid)
            : null;
    themeData._resource = "theme";
    return themeData;
}

export { extend };

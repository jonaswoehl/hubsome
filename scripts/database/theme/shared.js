import * as file from "../file/index.js";
const database = {
    file: file
}

function extend(themeData) {
    return new Promise(async function(resolve, reject) {
        try {
            themeData.config = themeData.config ? JSON.parse(themeData.config) : null;
            themeData.file = themeData.file_uuid !== null ? await database.file.data.get(themeData.file_uuid) : null;
            resolve(themeData);
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}
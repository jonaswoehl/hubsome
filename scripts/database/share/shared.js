import * as token from "../token/index.js";
import * as file from "../file/index.js";

const database = {
    file: file,
    token: token
}


function extend(shareItem) {
    return new Promise(async function(resolve, reject) {
        try {
            shareItem.token = await database.token.data.get(shareItem.token_uuid);
            switch (shareItem.resource) {
                case "file":
                    const fileData = await database.file.data.get(shareItem.resource_uuid);
                    await database.file.shared.extend(fileData);
                    fileData.content = await database.file.all.getByPathRegex(fileData.path + fileData.name);
                    if (fileData.content !== null) {
                        for (const fileContentItem of fileData.content) {
                            await database.file.shared.extend(fileContentItem)
                        }
                    }
                    shareItem.file = fileData;
                    break;
            }
            resolve(shareItem);
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}
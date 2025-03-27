import * as token from "../token/index.js";
import * as file from "../file/index.js";

const database = {
    file: file,
    token: token
};

/**
 *
 * @param {import("@hubsome/types").Share} shareItem
 * @returns {Promise<import("@hubsome/types").Share>}
 */
async function extend(shareItem) {
    shareItem.token = await database.token.data.get(shareItem.token_uuid);
    switch (shareItem.resource) {
        case "file":
            const fileData = await database.file.data.get(
                shareItem.resource_uuid
            );
            await database.file.shared.extend(fileData);
            fileData.content = await database.file.all.getByPathRegex(
                fileData.path + fileData.name
            );
            if (fileData.content !== null) {
                for (const fileContentItem of fileData.content) {
                    await database.file.shared.extend(fileContentItem);
                }
            }
            shareItem.file = fileData;
            break;
    }
    return shareItem;
}

export { extend };

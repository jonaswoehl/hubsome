import type { Share, ShareRaw } from "@types";

import database from "@src/scripts/database/index.js";

export async function extend(shareItem: ShareRaw): Promise<Share> {
    shareItem.token = await database.token.data.get(shareItem.token_uuid);
    switch (shareItem.resource) {
        case "file":
            const fileData = await database.file.data.get(
                shareItem.resource_uuid
            );
            if (!fileData) {
                throw `file with uuid ${shareItem.resource_uuid} not found`;
            }
            await database.file.shared.extend(fileData);
            fileData.content = await database.file.all.getByPathRegex(
                fileData.path + fileData.name
            );
            if (fileData.content) {
                for (const fileContentItem of fileData.content) {
                    await database.file.shared.extend(fileContentItem);
                }
            }
            shareItem.file = fileData;
            break;
    }
    shareItem._resource = "share";
    return shareItem as Share;
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;

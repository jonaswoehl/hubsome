import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (uuid: ResourceUUID): Promise<void> {
    await handleOnDelete("user", uuid);
    await database.user.data.remove(uuid);
    await database.passkey.data.removeByResource("user", uuid);
    await database.two_factor.data.removeByResource("user", uuid);
    await database.ai_chat.data.removeByIssuer(uuid);
    await hook["file/media/delete-for-resource"]("user", uuid, null, { event: false });
    for (const resource of ["file", "role", "user"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}

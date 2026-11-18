import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function (
    uuid: ResourceUUID,
    /** in case a custom resource based on the member template should be deleted */
    resourceCode?: ResourceIdentifier
): Promise<void> {
    if (resourceCode === "member") {
        resourceCode = undefined;
    }
    const memberData = await database.member.data.get(uuid, resourceCode);
    if (!memberData) {
        throw `member with uuid ${uuid} not found`;
    }
    await database.member.data.remove(uuid, resourceCode);
    await database.passkey.data.removeByResource(resourceCode ?? "member", uuid);
    await database.two_factor.data.removeByResource(resourceCode ?? "member", uuid);
    await hook["file/media/delete-for-resource"]("member", uuid, null, { event: false });
    if (resourceCode) {
        await core.cache.core.initializeResource("file");
        const written = await core.cache.core.removeCustomResourceItem(resourceCode, uuid);
        await locale.dictionary.removeResourceItem(resourceCode, uuid, written);
    } else {
        for (const resource of ["file", "member", "resource"]) {
            await core.cache.core.initializeResource(resource);
        }
    }
    await core.cache.session.rebuild();
}

import type { Field, FieldInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

type FieldCreateOptions = {
    /** skips rebuilding the cache of the resource and the sessions - for a caller creating several fields, that rebuilds them once afterwards */
    skip_cache?: boolean;
};

export default async function (
    fieldData: FieldInsert,
    options?: FieldCreateOptions
): Promise<Field> {
    const { resource } = fieldData;
    shared.field.validate(fieldData.code);
    const uuid = await database.field.data.create(fieldData);
    await database.field.shared.createResourceField(fieldData);
    await core.cache.core.addResource("field", uuid);
    if (!options?.skip_cache) {
        // a custom resource only rebuilds its own items (and those of the custom resources linking to it)
        await core.cache.core.initializeResource(resource);
        await core.cache.session.rebuild();
    }
    return core.cache.core.getResourceByKey<Field>("field", "uuid", uuid);
}

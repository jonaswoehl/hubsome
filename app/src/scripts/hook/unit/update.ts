import type { Unit, UnitUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (unitData: UnitUpdate): Promise<Unit> {
    const { uuid } = unitData;
    await database.unit.data.update(unitData);
    await core.cache.core.updateResource("unit", uuid);
    await core.cache.core.initializeResource("article");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("unit", "uuid", uuid);
}

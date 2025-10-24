import type { Unit, UnitInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (unitData: UnitInsert): Promise<Unit> {
    const uuid = await database.unit.data.create(unitData);
    await core.cache.core.addResource("unit", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Unit>("unit", "uuid", uuid);
}

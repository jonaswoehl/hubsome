import type { ResourceUUID, Setting, SettingCoreSecurity } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { clearReports, cspDefault, cspMode } from "@src/scripts/shared/csp.js";
import { StatusError } from "@src/scripts/shared/status.js";

/**
 * the content security policy of the backend and the website: `enforce` runs only the scripts of hubsome, the theme and
 * the content (they carry a nonce), `report` blocks nothing and collects what would be blocked, `off` sends none
 */
export default async function (
    csp: Partial<NonNullable<SettingCoreSecurity["csp"]>>,
    updatedBy?: ResourceUUID | null
): Promise<NonNullable<SettingCoreSecurity["csp"]>> {
    const security = await database.setting.core.security.get();
    if (!security) {
        throw "can not find setting data";
    }
    const next = { ...cspDefault, ...security.csp, ...csp };
    if (!cspMode.includes(next.backend) || !cspMode.includes(next.frontend)) {
        throw new StatusError(422, "csp_invalid", `backend and frontend are one of ${cspMode.join(", ")}`);
    }
    await database.setting.core.security.update({ ...security, csp: { backend: next.backend, frontend: next.frontend } }, updatedBy);
    // what was reported belongs to the policy before
    clearReports();
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.security.csp!;
}

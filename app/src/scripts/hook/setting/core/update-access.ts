import type {
    ResourceUUID,
    Setting,
    SettingCoreAccess
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { isEmail } from "@src/scripts/shared/email.js";

export default async function (
    accessData: SettingCoreAccess,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreAccess> {
    const notify = accessData.frontend.member.mail?.notify;
    if (notify && !isEmail(notify)) {
        throw new StatusError(422, "signup_notify_invalid", "frontend.member.mail.notify is an email address or null");
    }
    await database.setting.core.access.update(accessData, updatedBy);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.access;
}

import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import { decrypt } from "@src/scripts/shared/password.js";
import { attemptValid } from "@src/scripts/shared/attempt-limit.js";
import { createRecoveryCodes, recordEvent, refreshAccount } from "./shared.js";

/**
 * confirms a setup with the first code of the authenticator app - from now on a signin with the password asks for a
 * code. answers the recovery codes in plain text, the only time they are shown
 */
export default async function (resource: ResourceIdentifier, resourceUuid: ResourceUUID, code: string): Promise<{ recovery_code: string[] }> {
    const { attempt_limit: limit, window } = config.signin.two_factor;
    if (!attemptValid(`two_factor:${resource}:${resourceUuid}`, limit.account, limit.window_ms)) {
        throw new shared.status.Status(429, "too many codes tried - try again later");
    }
    const item = await database.two_factor.data.getByResource(resource, resourceUuid);
    if (!item || item.active) {
        throw new shared.status.Status(404, "no setup of a second factor waiting");
    }
    const step = shared.totp.findStep(decrypt(item.secret), code, window);
    if (step === null) {
        throw new shared.status.Status(400, "the code does not fit");
    }
    const recovery = createRecoveryCodes();
    await database.two_factor.data.activate(item.uuid, step, recovery.hash);
    await recordEvent(resource, resourceUuid, "two_factor/enable");
    await refreshAccount(resource, resourceUuid);
    return { recovery_code: recovery.plain };
}

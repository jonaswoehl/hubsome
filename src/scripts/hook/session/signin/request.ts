import type {
    CoreResource,
    Environment,
    MemberTemplate,
    ResourceBase,
    ResourceTable,
    SessionId,
    SessionIssuer,
    Setting
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import * as email from "@src/scripts/email/index.js";

/**
 * requests the signin via email link
 */
export default async function (
    sessionId: SessionId,
    targetNamespace: Environment,
    emailAddress: string,
    redirectUrl?: string
) {
    const target = targetNamespace ?? "frontend";
    let resource: SessionIssuer = target === "backend" ? "user" : "member";
    try {
        await database[resource].data.verifyEmail(emailAddress);
    } catch (error) {
        if (resource !== "member") {
            throw error;
        }
    }
    if (
        target === "frontend" &&
        resource === "member" &&
        !core.cache.core.get<Setting>("setting").core.access.frontend[resource]
            .active
    ) {
        throw new shared.status.Status(403);
    }
    const uuid = await database[resource].data.getUuid(emailAddress);
    if (!uuid) {
        throw `can not get ${resource} uuid for email ${emailAddress}`;
    }
    const recipientData =
        core.cache.core.get<MemberTemplate>(resource)?.find(function (item) {
            return item.uuid === uuid;
        }) ?? null;
    if (!recipientData) {
        throw new shared.status.Status(404);
    }
    if (!recipientData.active) {
        throw new shared.status.Status(403, "resource is inactive");
    }
    const setting = core.cache.core.get<Setting>("setting");
    const token = shared.token.create(setting.core.security.token.length);
    const tokenConfig = redirectUrl ? { redirect: redirectUrl } : null;
    await database.token.data.create({
        resource,
        resource_uuid: uuid,
        type: "signin",
        token,
        config: tokenConfig,
        expires_at: shared.token.getExpiryDate(new Date())
    });
    const tokenData = await database.token.data.getByToken(token);
    if (!tokenData) {
        throw `can not find token ${token}`;
    }
    await email.signin(
        recipientData,
        database.token.shared.extend(tokenData),
        resource,
        sessionId
    );
    return {
        issuer: recipientData,
        resource,
        target,
        token: tokenData
    };
}

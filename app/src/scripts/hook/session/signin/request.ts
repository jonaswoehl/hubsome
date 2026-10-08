import type {
    Environment,
    MemberTemplate,
    ResourceIdentifier,
    SessionId,
    Setting
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import email from "@src/scripts/email/index.js";
import session from "@src/scripts/session/index.js";

/**
 * resolves the account a signin link is requested for: a user for the backend, for the frontend a
 * member or a custom resource built on the member template
 */
async function getRecipient(
    target: Environment,
    emailAddress: string
): Promise<{ resource: ResourceIdentifier; data: MemberTemplate }> {
    if (target === "backend") {
        await database.user.data.verifyEmail(emailAddress);
        const uuid = await database.user.data.getUuid(emailAddress);
        if (!uuid) {
            throw `can not get user uuid for email ${emailAddress}`;
        }
        const data = core.cache.core.get<MemberTemplate>("user")?.find(item => item.uuid === uuid);
        if (!data) {
            throw new shared.status.Status(404);
        }
        return { resource: "user", data };
    }
    if (!core.cache.core.get<Setting>("setting").core.access.frontend.member.active) {
        throw new shared.status.Status(403);
    }
    const recipient = await session.memberTemplate.findByEmail(emailAddress);
    if (!recipient) {
        throw new shared.status.Status(404);
    }
    return recipient;
}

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
    const { resource, data: recipientData } = await getRecipient(target, emailAddress);
    if (!recipientData.active) {
        throw new shared.status.Status(403, "resource is inactive");
    }
    const { uuid } = recipientData;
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

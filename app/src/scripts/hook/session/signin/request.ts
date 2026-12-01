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
import { createSigninCode } from "./code.js";
import { getPathLocal } from "@src/scripts/shared/redirect.js";
import { attemptValid } from "@src/scripts/shared/attempt-limit.js";
import * as config from "@src/config.js";
import { isBusinessActive } from "@src/scripts/session/member-template.js";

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
    // a mail can be asked for anybody's address - so not over and over, and not endlessly from one session
    const address = String(emailAddress ?? "").trim().toLowerCase();
    if (!attemptValid(`signin:email:${address}`, config.signin.email.attempt_limit.address, config.signin.email.attempt_limit.window_ms) || !attemptValid(`signin:session:${sessionId}`, config.signin.email.attempt_limit.session, config.signin.email.attempt_limit.window_ms)) {
        throw new shared.status.Status(429, "too many signin requests - try again later");
    }
    const { resource, data: recipientData } = await getRecipient(target, emailAddress);
    if (!recipientData.active || !isBusinessActive(resource, recipientData)) {
        throw new shared.status.Status(403, "resource is inactive");
    }
    const { uuid } = recipientData;
    const setting = core.cache.core.get<Setting>("setting");
    const token = shared.token.create(setting.core.security.token.length);
    // members get a code with the link as well - the link opens the default browser, which is the wrong one for
    // an app signing in (see session/signin/code)
    // salted with the token as it is stored (its hash), which is what the check of the code reads
    const code = target === "frontend" ? createSigninCode(database.token.data.hashToken(token)) : null;
    // only a path within the instance is kept - the link of the mail must never lead elsewhere after the signin
    const redirectLocal = getPathLocal(redirectUrl);
    const tokenConfig = {
        ...(redirectLocal ? { redirect: redirectLocal } : {}),
        ...(code ? { code: code.stored } : {})
    };
    const tokenUuid = await database.token.data.create({
        resource,
        resource_uuid: uuid,
        type: "signin",
        token,
        config: Object.keys(tokenConfig).length > 0 ? tokenConfig : null,
        expires_at: shared.token.getExpiryDate(new Date())
    });
    const tokenStored = await database.token.data.get(tokenUuid);
    if (!tokenStored) {
        throw `can not find token ${tokenUuid}`;
    }
    // stored as its hash - the mail gets the token itself, the one time it is in plain text
    const tokenData = { ...tokenStored, token };
    try {
        await email.signin(
            recipientData,
            database.token.shared.extend(tokenData),
            resource,
            sessionId,
            code?.plain ?? null
        );
    } catch (error) {
        console.log("[signin] the login link could not be sent", error);
        await database.token.data.remove(tokenUuid);
        throw new shared.status.StatusError(502, "email_failed", "the login link could not be sent");
    }
    return {
        issuer: recipientData,
        resource,
        target,
        token: tokenData
    };
}

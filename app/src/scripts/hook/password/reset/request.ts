import type {
    Environment,
    MemberTemplate,
    ResourceIdentifier,
    SessionId,
    Setting
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import email from "@src/scripts/email/index.js";
import shared from "@src/scripts/shared/index.js";
import session from "@src/scripts/session/index.js";
import { attemptValid } from "@src/scripts/shared/attempt-limit.js";
import * as config from "@src/config.js";
import { isBusinessActive } from "@src/scripts/session/member-template.js";

/**
 * starts a self service password reset by mailing a one time link
 */
export default async function (
    sessionId: SessionId,
    targetNamespace: Environment,
    emailAddress: string,
    options?: {
        /** overrides the page the mailed link points at, defaults to `/password-reset` */
        path?: string | null;
        /** how long the link stays valid, in minutes - defaults to the signin token window */
        expiry_minutes?: number;
    }
): Promise<{ sent: boolean }> {
    const target = targetNamespace === "backend" ? "backend" : "frontend";

    // a mail can be asked for anybody's address - so not over and over, and not endlessly from one session
    const address = String(emailAddress ?? "").trim().toLowerCase();
    if (!attemptValid(`password_reset:email:${address}`, config.signin.email.attempt_limit.address, config.signin.email.attempt_limit.window_ms) || !attemptValid(`password_reset:session:${sessionId}`, config.signin.email.attempt_limit.session, config.signin.email.attempt_limit.window_ms)) {
        return { 
            sent: false 
        };
    }

    try {
        if (
            target === "frontend" &&
            !core.cache.core.get<Setting>("setting").core.access.frontend.member
                .active
        ) {
            throw new shared.status.Status(403);
        }

        // for the frontend a member or a member of a custom resource built on the member template
        const recipient: { resource: ResourceIdentifier; data: MemberTemplate } | null =
            target === "backend"
                ? await (async function () {
                    const uuid = await database.user.data.getUuid(emailAddress);
                    const data = core.cache.core
                        .get<MemberTemplate>("user")
                        ?.find(item => item.uuid === uuid);
                    return uuid && data ? { resource: "user", data } : null;
                })()
                : await session.memberTemplate.findByEmail(emailAddress);
        if (!recipient) {
            throw "no account for this address";
        }
        const { resource, data: recipientData } = recipient;
        const { uuid } = recipientData;
        if (!recipientData.active || !isBusinessActive(resource, recipientData)) {
            throw "account is unknown or inactive";
        }

        // a new request invalidates the links handed out before it, so a reset mail that was forwarded or left lying around stops working as soon as another one is asked for
        await database.token.data.destroyByResource(resource, uuid, "password_reset");

        const setting = core.cache.core.get<Setting>("setting");
        const token = shared.token.create(setting.core.security.token.length);
        const tokenUuid = await database.token.data.create({
            resource,
            resource_uuid: uuid,
            type: "password_reset",
            config: options?.path ? { path: options.path } : null,
            token,
            expires_at: shared.token.getExpiryDate(new Date(), options?.expiry_minutes)
        });
        const tokenStored = await database.token.data.get(tokenUuid);
        if (!tokenStored) {
            throw `can not find token ${tokenUuid}`;
        }
        // stored as its hash - the mail gets the token itself, the one time it is in plain text
        const tokenData = { ...tokenStored, token };

        await email.password_reset(
            recipientData,
            database.token.shared.extend(tokenData),
            resource,
            sessionId,
            options?.path
        );
        return { sent: true };
    } catch (error) {
        console.log(error);
        return { sent: false };
    }
}

import type {
    ResourceIdentifier,
    ResourceUUID,
    SessionId,
    Setting
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { getMailLocale } from "@src/scripts/email/render.js";
import email from "@src/scripts/email/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";
import type { SignupTokenConfig } from "@src/scripts/session/signup.js";
import { getPathLocal } from "@src/scripts/shared/redirect.js";
import { attemptValid } from "@src/scripts/shared/attempt-limit.js";
import * as config from "@src/config.js";
import { createSigninCode } from "../signin/code.js";

/**
 * starts a self service registration by mailing a one time link - and a 6-digit code for the same signup, for a
 * browser the link does not open in, e.g. the signup of an app
 */
export default async function (
    sessionId: SessionId,
    emailAddress: string,
    options?: {
        /** the custom resource built on the member template to register into, defaults to `member` */
        resource?: ResourceIdentifier | null | undefined;
        first_name?: string | null | undefined;
        last_name?: string | null | undefined;
        gender_uuid?: ResourceUUID | null | undefined;
        /** where the completed signup sends the browser */
        redirect?: string | null | undefined;
        /** overrides the page the mailed link points at, defaults to `/signup` */
        path?: string | null | undefined;
        /** how long the link stays valid, in minutes - defaults to the signin token window */
        expiry_minutes?: number | undefined;
    }
): Promise<{ sent: boolean; resource: ResourceIdentifier }> {
    const resource = session.signup.resolveResource(options?.resource);
    session.signup.assertEmailAllowed(emailAddress);
    const genderUuid = session.signup.resolveGender(options?.gender_uuid);

    // a mail can be asked for anybody's address - so not over and over, and not endlessly from one session. answered
    // like any other request that sent nothing, so it tells nothing about the address
    const address = String(emailAddress ?? "").trim().toLowerCase();
    if (!attemptValid(`signup:email:${address}`, config.signin.email.attempt_limit.address, config.signin.email.attempt_limit.window_ms) || !attemptValid(`signup:session:${sessionId}`, config.signin.email.attempt_limit.session, config.signin.email.attempt_limit.window_ms)) {
        return { sent: false, resource: options?.resource ?? "member" };
    }
    try {
        if (typeof emailAddress !== "string" || emailAddress.length === 0) {
            throw "no email address given";
        }
        // make sure, the email address is not taken yet
        for (const resourceValid of session.signup.getResourceValid()) {
            if (await database.member.data.getUuid(emailAddress, resourceValid)) {
                throw `${emailAddress} is already taken in ${resourceValid}`;
            }
        }

        // a new request invalidates the links handed out before it, so a signup mail that was forwarded or left lying around stops working as soon as another one is asked for
        await database.token.data.destroyByConfigValue(
            resource,
            "signup",
            "email",
            emailAddress
        );

        const setting = core.cache.core.get<Setting>("setting");
        const token = shared.token.create(setting.core.security.token.length);
        // salted with the token as it is stored (its hash), which is what the check of the code reads
        const code = createSigninCode(database.token.data.hashToken(token));
        const config: SignupTokenConfig = {
            email: emailAddress,
            first_name: options?.first_name ?? null,
            last_name: options?.last_name ?? null,
            gender_uuid: genderUuid,
            // paths within the instance only - the link of the mail carries the token, it must never point elsewhere
            redirect: getPathLocal(options?.redirect),
            ...(getPathLocal(options?.path) ? { path: getPathLocal(options?.path)! } : {}),
            code: code.stored,
            // the language of the visitor - the account and its mails are created in it, whichever browser opens the link
            locale: getMailLocale(core.cache.session.get(sessionId, "frontend")?.connection?.request?.locale)
        };
        const tokenUuid = await database.token.data.create({
            resource,
            // not created yet, which will be done by the execute hook
            resource_uuid: shared.uuid.create(),
            type: "signup",
            config,
            token,
            expires_at: shared.token.getExpiryDate(new Date(), options?.expiry_minutes)
        });
        const tokenStored = await database.token.data.get(tokenUuid);
        if (!tokenStored) {
            throw `can not find token ${tokenUuid}`;
        }
        // stored as its hash - the mail gets the token itself, the one time it is in plain text
        const tokenData = { ...tokenStored, token };

        await email.signup(
            {
                email: emailAddress,
                first_name: config.first_name,
                last_name: config.last_name
            },
            database.token.shared.extend(tokenData),
            resource,
            sessionId,
            options?.path,
            code.plain
        );
        return { sent: true, resource };
    } catch (error) {
        console.log(error);
        return { sent: false, resource };
    }
}

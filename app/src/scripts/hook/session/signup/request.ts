import type {
    ResourceIdentifier,
    ResourceUUID,
    SessionId,
    Setting
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import email from "@src/scripts/email/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";
import type { SignupTokenConfig } from "@src/scripts/session/signup.js";

/**
 * starts a self service registration by mailing a one time link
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
        const config: SignupTokenConfig = {
            email: emailAddress,
            first_name: options?.first_name ?? null,
            last_name: options?.last_name ?? null,
            gender_uuid: genderUuid,
            redirect: options?.redirect ?? null,
            ...(options?.path ? { path: options.path } : {})
        };
        await database.token.data.create({
            resource,
            // not created yet, which will be done by the execute hook
            resource_uuid: shared.uuid.create(),
            type: "signup",
            config,
            token,
            expires_at: shared.token.getExpiryDate(new Date(), options?.expiry_minutes)
        });
        const tokenData = await database.token.data.getByToken(token);
        if (!tokenData) {
            throw `can not find token ${token}`;
        }

        await email.signup(
            {
                email: emailAddress,
                first_name: config.first_name,
                last_name: config.last_name
            },
            database.token.shared.extend(tokenData),
            resource,
            sessionId,
            options?.path
        );
        return { sent: true, resource };
    } catch (error) {
        console.log(error);
        return { sent: false, resource };
    }
}

import type {
    MemberInsert,
    MemberTemplate,
    ResourceIdentifier,
    ResourceUUID,
    Setting
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { queueMemberMail, sendMemberMail, sendSignupNotice } from "@src/scripts/email/member.js";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";
import * as config from "@src/config.js";
import webhook from "@src/scripts/webhook/index.js";
import type { SignupTokenConfig } from "@src/scripts/session/signup.js";
import type { verifyStored } from "./verify.js";

export type SignupExecuteData = {
    password?: string | null | undefined;
    first_name?: string | null | undefined;
    last_name?: string | null | undefined;
    gender_uuid?: ResourceUUID | null | undefined;
};

export type SignupExecuteResult = {
    issuer: MemberTemplate;
    resource: ResourceIdentifier;
    /** false when the account was created pending approval */
    active: boolean;
    config: SignupTokenConfig;
};

/**
 * redeems a signup token and creates the account
 */
export default async function (
    token: string,
    data?: SignupExecuteData
): Promise<SignupExecuteResult> {
    return executeVerified(await hook["session/signup/verify"](token), data);
}

/**
 * creates the account of a verified signup token - of its link (`session/signup/execute`) or of its code
 * (`session/signup/code`)
 */
export async function executeVerified(
    verified: Awaited<ReturnType<typeof verifyStored>>,
    data?: SignupExecuteData
): Promise<SignupExecuteResult> {
    const { resource, config: signupConfig, token: tokenData } = verified;

    // re-checked against the live table rather than against the request
    // another signup or a user creating the account by hand can have taken the address while the link was in the mailbox
    for (const resourceValid of session.signup.getResourceValid()) {
        if (await database.member.data.getUuid(signupConfig.email, resourceValid)) {
            throw new shared.status.Status(
                403,
                "an account for this address already exists"
            );
        }
    }

    const active = session.signup.getMode() === "direct";
    const password = data?.password ?? null;
    if (password !== null && (typeof password !== "string" || password.length === 0)) {
        throw new shared.status.Status(400, "no password given");
    }
    // as anywhere else a password is set
    if (password !== null && password.length < config.signin.password.length_min) {
        throw new shared.status.Status(400, `a password needs at least ${config.signin.password.length_min} characters`);
    }

    const firstName = data?.first_name || signupConfig.first_name || null;
    const lastName = data?.last_name || signupConfig.last_name || null;
    if (!firstName || !lastName) {
        throw new shared.status.Status(400, "no name given");
    }

    const genderUuid = data?.gender_uuid
        ? session.signup.resolveGender(data.gender_uuid)
        : session.signup.resolveGenderStored(signupConfig.gender_uuid);

    const memberData: MemberInsert = {
        uuid: tokenData.resource_uuid,
        email: signupConfig.email,
        gender_uuid: genderUuid,
        first_name: firstName,
        last_name: lastName,
        password,
        active,
        mail_locale: signupConfig.locale ?? null,
        created_by: "signup"
    };
    const issuer = await hook["member/create"](
        memberData,
        resource === "member" ? undefined : resource
    );

    await database.token.data.destroyByConfigValue(
        resource,
        "signup",
        "email",
        signupConfig.email
    );
    const eventUuid = await database.event.data.create({
        resource,
        resource_uuid: issuer.uuid,
        created_by: issuer.uuid,
        event: "signup"
    });
    webhook.dispatch.dispatchEventByUuid(eventUuid);

    if (active && core.cache.core.get<Setting>("setting").core.access.frontend.member.mail?.welcome) {
        queueMemberMail(sendMemberMail("welcome", issuer, resource), `the welcome mail to ${resource} ${issuer.uuid}`);
    }
    queueMemberMail(sendSignupNotice(issuer, resource), `the notice about the signup of ${resource} ${issuer.uuid}`);

    return { issuer, resource, active, config: signupConfig };
}

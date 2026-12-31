// the examples of the hooks of the people (members, businesses, memberships, policies, signin, tokens, passkeys, the
// second factor, the password) for docs/hooks.md - checked by the compiler (npm run docs:examples), never run. what
// lies between `// #region <hook>` and `// #endregion` is shown with the hook, the comment `// →` is what it returns
import type {
    Business,
    ContextShared,
    Member,
    Membership,
    Page,
    Policy,
    ResourceUUID,
    SessionIssuer
} from "@hubsome/types";

declare const utility: ContextShared;
declare const memberUuid: ResourceUUID;
declare const businessUuid: ResourceUUID;
declare const membershipUuid: ResourceUUID;
declare const policyUuid: ResourceUUID;
declare const countryUuid: ResourceUUID;
declare const genderUuid: ResourceUUID;
declare const tagUuid: ResourceUUID;
declare const passkeyUuid: ResourceUUID;
declare const tokenUuid: ResourceUUID;
declare const userUuid: ResourceUUID;
declare const pageUuid: ResourceUUID;
/** what the visitor typed into a form */
declare const input: { email: string; password: string; code: string; challenge: string; token: string };
/** what the browser answered to `navigator.credentials.create` */
declare const credential: Parameters<ContextShared["hook"]["passkey/registration/verify"]>[3];

/** the reason of an error a hook throws with a status, e.g. `two_factor_required` */
function reasonOf(error: unknown): string | undefined {
    return (error as { reason?: string } | null)?.reason;
}

export async function memberCreate(): Promise<void> {
    // #region member/create
    // a member an import or a form of an extension creates - active, so that it can sign in at once. without
    // `password` it signs in with a link or code by mail
    const member = await utility.hook["member/create"]({
        first_name: "Anna",
        last_name: "Schmidt",
        email: "anna.schmidt@example.com",
        password: "<a password of at least the minimum length>",
        gender_uuid: genderUuid,
        business_uuid: businessUuid,
        active: true
    });
    // → { uuid: "c7a2…", first_name: "Anna", last_name: "Schmidt", email: "anna.schmidt@example.com", active: true,
    //     has_password: true, has_two_factor: false, business_uuid: "41d0…", _resource: "member", … }
    // #endregion
    void member;
}

export async function memberDelete(): Promise<void> {
    // #region member/delete
    // the member goes with its passkeys, its second factor and its media files - an item of a resource on the
    // member template (here: partner) is deleted with its code
    await utility.hook["member/delete"](memberUuid);
    await utility.hook["member/delete"]("8e3b1f04-6c2d-4a7e-9b15-0d4c2e8f6a37", "partner");
    // → nothing
    // #endregion
}

export async function memberUpdate(): Promise<void> {
    // #region member/update
    // every property is written: read the member first and pass all of it with the change - `active` left out would
    // switch the account off. the password is not changed here (shared/update-password)
    const member = utility.hook["cache/get-resource-by-key"]<Member>("member", "uuid", memberUuid);
    const updated = await utility.hook["member/update"]({
        uuid: member.uuid,
        business_uuid: member.business_uuid,
        gender_uuid: member.gender_uuid,
        first_name: member.first_name,
        last_name: "Schmidt-Berger",
        email: member.email,
        slug: member.slug,
        page_uuid: member.page_uuid,
        sitemap_exclude: member.sitemap_exclude,
        active: member.active,
        // custom fields only when given - by their code
        field: [{ code: "phone", value: "+49 30 1234567" }]
    });
    // → { uuid: "c7a2…", first_name: "Anna", last_name: "Schmidt-Berger", active: true, field: [ … ], … }
    // #endregion
    void updated;
}

export async function businessCreate(): Promise<void> {
    // #region business/create
    // a business its members belong to - website, tags and custom fields are set afterwards with business/update
    const business = await utility.hook["business/create"]({
        name: "Bäckerei Krume GmbH",
        alias: "Krume",
        slug: "krume",
        street: "Kastanienallee",
        street_number: "12",
        postal_code: "10435",
        city: "Berlin",
        country_uuid: countryUuid,
        reference_number: "K-1024",
        active: true
    });
    // → { uuid: "41d0…", name: "Bäckerei Krume GmbH", alias: "Krume", city: "Berlin", active: true,
    //     _resource: "business", … }

    // many at once: the cache is rebuilt once hubsome reloads the businesses - and nothing is returned
    await utility.hook["business/create"]({ name: "Café Lindgren", active: true }, { cache_rebuild: false });
    // #endregion
    void business;
}

export async function businessDelete(): Promise<void> {
    // #region business/delete
    // with its links (e.g. its tags) and its media files - its members stay and still name it in business_uuid
    await utility.hook["business/delete"](businessUuid);
    // → nothing
    // #endregion
}

export async function businessUpdate(): Promise<void> {
    // #region business/update
    // every property is written: read the business first and pass all of it with the change - `tag` left out
    // removes its tags, `active` left out switches it off
    const business = utility.hook["cache/get-resource-by-key"]<Business>("business", "uuid", businessUuid);
    const updated = await utility.hook["business/update"]({
        uuid: business.uuid,
        name: business.name,
        alias: business.alias,
        slug: business.slug,
        page_uuid: business.page_uuid,
        sitemap_exclude: business.sitemap_exclude,
        street: business.street,
        street_number: business.street_number,
        postal_code: business.postal_code,
        city: business.city,
        country_uuid: business.country_uuid,
        reference_number: business.reference_number,
        website: "https://krume.example.com",
        active: business.active,
        tag: [...(business.tag ?? []).map(item => item.uuid), tagUuid]
    });
    // → { uuid: "41d0…", name: "Bäckerei Krume GmbH", website: "https://krume.example.com", tag: [{ … }, { … }], … }
    // #endregion
    void updated;
}

export async function membershipCreate(): Promise<void> {
    // #region membership/create
    // a level of membership policies can grant access to - the descriptions take the blocks of the editor or html
    const membership = await utility.hook["membership/create"]({
        name: "Premium",
        description_external: "<p>All project templates, the video courses and a discount of 10 % in the shop.</p>",
        description_internal: "<p>Billed yearly, see the subscription of the article Premium.</p>"
    });
    // → { uuid: "e08f…", name: "Premium", description_external: [{ type: "html", … }],
    //     description_external_html: "<p>All project templates, …</p>", _resource: "membership", … }
    // #endregion
    void membership;
}

export async function membershipDelete(): Promise<void> {
    // #region membership/delete
    // the membership is removed from the policies that list it as well
    await utility.hook["membership/delete"](membershipUuid);
    // → nothing
    // #endregion
}

export async function membershipUpdate(): Promise<void> {
    // #region membership/update
    // name and both descriptions - a description left out is emptied, so the internal one is passed on as it is
    const membership = utility.hook["cache/get-resource-by-key"]<Membership>("membership", "uuid", membershipUuid);
    const updated = await utility.hook["membership/update"]({
        uuid: membership.uuid,
        name: "Premium",
        description_external: "<p>All project templates, the video courses and a discount of 15 % in the shop.</p>",
        description_internal: membership.description_internal
    });
    // → { uuid: "e08f…", name: "Premium", description_external_html: "<p>… 15 % in the shop.</p>", … }
    // #endregion
    void updated;
}

export async function policyCreate(): Promise<void> {
    // #region policy/create
    // a policy is created without its members, businesses and memberships - policy/update adds them
    const policy = await utility.hook["policy/create"]({
        code: "premium",
        name: "Premium content",
        active: true
    });
    // → { uuid: "5b97…", code: "premium", name: "Premium content", active: true, item: null, _resource: "policy", … }
    // #endregion
    void policy;
}

export async function policyDelete(): Promise<void> {
    // #region policy/delete
    await utility.hook["policy/delete"](policyUuid);
    // → nothing
    // #endregion
}

export async function policyUpdate(): Promise<void> {
    // #region policy/update
    // grants the membership Premium, but keeps out one business of it - `item` replaces what the policy held;
    // `code`, `name` and `active` are written as well
    const policy = utility.hook["cache/get-resource-by-key"]<Policy>("policy", "uuid", policyUuid);
    const updated = await utility.hook["policy/update"]({
        uuid: policy.uuid,
        code: policy.code,
        name: policy.name,
        active: true,
        item: [
            { resource: "membership", resource_uuid: [membershipUuid] },
            { resource: "business", resource_uuid: [businessUuid], inverse: true }
        ]
    });
    // → { uuid: "5b97…", code: "premium", active: true, inverse: ["business"],
    //     item: { membership: [{ name: "Premium", … }], business: [{ name: "Bäckerei Krume GmbH", … }], member: [] }, … }
    // #endregion
    void updated;
}

export function policyVerify(): void {
    // #region policy/verify
    // whether the member of the session may open a page - by the active policies of the page and of its collections
    const page = utility.hook["cache/get-resource-by-key"]<Page>("page", "uuid", pageUuid);
    const { resource, uuid } = utility.session.getIssuer();
    const requester = utility.hook["cache/get-resource-by-key"]<Member>(resource, "uuid", uuid);
    const allowed = utility.hook["policy/verify"](page, requester, resource);
    // → true - or false for a guest, or when no active policy of the page applies to the member
    // #endregion
    void allowed;
}

export async function sessionSigninCode(): Promise<void> {
    // #region session/signin/code
    // the 6-digit code of the signin mail (session/signin/request), typed in instead of opening the link - it checks
    // the code and uses the mail up, the signin itself is session/signin/execute
    const { issuer, resource } = await utility.hook["session/signin/code"](input.email, "482913", "frontend");
    await utility.hook["session/signin/execute"](utility.session.id, issuer.uuid, resource as SessionIssuer);
    // → { issuer: { uuid: "c7a2…", email: "anna.schmidt@example.com", … }, resource: "member" }
    // #endregion
}

export async function sessionSigninExecute(): Promise<void> {
    // #region session/signin/execute
    // signs the session in once the account is verified - it checks nothing itself. the guest of the session is
    // deleted, its cart does not carry over
    const member = await utility.hook["session/signin/validate"](input.email, input.password, utility.session.id);
    await utility.hook["session/signin/execute"](utility.session.id, member.uuid, "member");
    // → nothing - the session is signed in as the member and the event signin is recorded
    // #endregion
}

export async function sessionSigninRequest(): Promise<void> {
    // #region session/signin/request
    // a signin without a password: a mail with a link and a 6-digit code (session/signin/code), valid for two hours.
    // after the signin the link leads to /account
    const { issuer, resource } = await utility.hook["session/signin/request"](
        utility.session.id,
        "frontend",
        input.email,
        "/account"
    );
    // → { issuer: { uuid: "c7a2…", email: "anna.schmidt@example.com", … }, resource: "member", target: "frontend",
    //     token: { type: "signin", … } }
    // #endregion
    void issuer;
    void resource;
}

export async function sessionSigninTwoFactor(): Promise<void> {
    // #region session/signin/two-factor
    // the second step of a signin with a password: session/signin/validate threw two_factor_required with a
    // challenge, the form asked for the code of the authenticator app (or a recovery code)
    try {
        const member = await utility.hook["session/signin/two-factor"](input.challenge, input.code, utility.session.id);
        await utility.hook["session/signin/execute"](utility.session.id, member.uuid, "member");
        // → the member - now signed in
    } catch (error) {
        // two_factor_invalid: ask for the code again - two_factor_expired: ask for the password again
        if (reasonOf(error) !== "two_factor_invalid") {
            throw error;
        }
    }
    // #endregion
}

export async function sessionSigninValidate(): Promise<void> {
    // #region session/signin/validate
    // checks email and password - pass the session, so that an account with a second factor gets its challenge
    try {
        const member = await utility.hook["session/signin/validate"](input.email, input.password, utility.session.id);
        await utility.hook["session/signin/execute"](utility.session.id, member.uuid, "member");
        // → { uuid: "c7a2…", email: "anna.schmidt@example.com", has_two_factor: false, _resource: "member", … }
    } catch (error) {
        if (reasonOf(error) === "two_factor_required") {
            // the password fits - ask for the code and hand both to session/signin/two-factor
            const { challenge } = (error as { data: { challenge: string } }).data;
            void challenge;
        } else {
            // invalid combination of email and password, or 429 for too many attempts
            throw error;
        }
    }
    // #endregion
}

export async function sessionSignupCode(): Promise<void> {
    // #region session/signup/code
    // the 6-digit code of the signup mail (session/signup/request), typed in instead of opening the link - e.g. in the
    // browser session of an app. it creates the account like the link; the signin is session/signin/execute
    const { issuer, resource, active } = await utility.hook["session/signup/code"](input.email, "482913");
    if (active) {
        await utility.hook["session/signin/execute"](utility.session.id, issuer.uuid, resource as SessionIssuer);
    }
    // → { issuer: { uuid: "c7a2…", … }, resource: "member", active: true, config: { email: "anna.schmidt@example.com", … } }
    // #endregion
}

export async function sessionSignupExecute(): Promise<void> {
    // #region session/signup/execute
    // the page of the link of the signup mail: the token from its address, the password from the form - names given
    // here win over those of session/signup/request
    const { issuer, resource, active, config } = await utility.hook["session/signup/execute"](input.token, {
        password: input.password,
        first_name: "Anna",
        last_name: "Schmidt"
    });
    // with the signup mode direct the account is active and may be signed in at once - with approval it waits
    if (active) {
        await utility.hook["session/signin/execute"](utility.session.id, issuer.uuid, resource as SessionIssuer);
    }
    // → { issuer: { uuid: "c7a2…", … }, resource: "member", active: true,
    //     config: { email: "anna.schmidt@example.com", first_name: "Anna", redirect: "/welcome", path: "/signup" } }
    // #endregion
    void config;
}

export async function sessionSignupRequest(): Promise<void> {
    // #region session/signup/request
    // a signup form: a mail with a link to /signup that is valid for a day - the visitor sees the same answer
    // whether the address was free or not, `sent` would tell
    const { resource } = await utility.hook["session/signup/request"](utility.session.id, input.email, {
        first_name: "Anna",
        last_name: "Schmidt",
        redirect: "/welcome",
        expiry_minutes: 24 * 60
    });
    // → { sent: true, resource: "member" }
    // #endregion
    void resource;
}

export async function tokenAccessCreate(): Promise<void> {
    // #region token/access/create
    // a member token for an app on a phone - it opens the API as the member until it expires or is deleted. the
    // secret is given out this once, it is stored as a hash
    const { token, data } = await utility.hook["token/access/create"]({
        resource: "member",
        resource_uuid: memberUuid,
        name: "iPhone of Anna",
        expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
    });
    // → { token: "<the secret>", data: { uuid: "0b4c…", type: "access", resource: "member", hint: "a1b2…f9e0",
    //     name: "iPhone of Anna", expires_at: …, last_used_at: null, … } }

    // an API key of an API instead
    await utility.hook["token/access/create"]({ api_uuid: "3f6e9a10-2d4b-4c8e-a7f1-5b0c9d2e8a46", name: "Shop sync" });
    // #endregion
    void token;
    void data;
}

export function tokenAccessGetByResource(): void {
    // #region token/access/get-by-resource
    // the devices a member is signed in on - newest first, without the expired ones and without the secrets
    const device = utility.hook["token/access/get-by-resource"](memberUuid, "member");
    // the keys of an API - `api` is the default
    const key = utility.hook["token/access/get-by-resource"]("3f6e9a10-2d4b-4c8e-a7f1-5b0c9d2e8a46");
    // → [{ uuid: "0b4c…", name: "iPhone of Anna", hint: "a1b2…f9e0", last_used_at: …, expires_at: …, … }]
    // #endregion
    void device;
    void key;
}

export function tokenAccessVerify(header: string): void {
    // #region token/access/verify
    // an endpoint of an extension with a bearer token - null for an unknown or expired one. whether the API or the
    // member is still active is not checked here
    const token = utility.hook["token/access/verify"](header.replace(/^Bearer /, ""));
    if (!token) {
        throw utility.status(401, "unauthorized", "the token is not valid");
    }
    // → { uuid: "0b4c…", type: "access", resource: "member", resource_uuid: "c7a2…", … }
    // #endregion
}

export async function tokenCreate(): Promise<void> {
    // #region token/create
    // a link that shows a page before it is published - the token is stored in plain text and returned with it
    const token = await utility.hook["token/create"]({
        resource: "page",
        resource_uuid: pageUuid,
        type: "preview",
        name: "Review by the editor",
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });
    // → { uuid: "9d1a…", type: "preview", token: "<the secret>", resource: "page", resource_uuid: "…", hint: null,
    //     expires_at: …, … }
    // #endregion
    void token;
}

export async function tokenDelete(): Promise<void> {
    // #region token/delete
    // signs a device of the member out - its member token stops opening the API at once
    await utility.hook["token/delete"](tokenUuid);
    // without the event on the holder, e.g. when cleaning up
    await utility.hook["token/delete"](tokenUuid, { event: false });
    // → nothing - an unknown uuid is no error
    // #endregion
}

export async function tokenGenericCreate(): Promise<void> {
    // #region token/generic/create
    // an app password of an extension, e.g. for a calendar app that can not sign in with a passkey - verified only
    // for its scope. the secret is given out this once
    const { token, data } = await utility.hook["token/generic/create"]({
        resource: "member",
        resource_uuid: memberUuid,
        scope: "caldav",
        name: "Calendar on the laptop"
    });
    // → { token: "<the secret>", data: { uuid: "6e2f…", type: "generic", scope: "caldav", hint: "c3d4…7a8b",
    //     name: "Calendar on the laptop", … } }
    // #endregion
    void token;
    void data;
}

export function tokenGenericGetByResource(): void {
    // #region token/generic/get-by-resource
    // the app passwords of the member, for a list in its account - without their secret
    const token = utility.hook["token/generic/get-by-resource"]("member", memberUuid, "caldav");
    // → [{ uuid: "6e2f…", scope: "caldav", name: "Calendar on the laptop", hint: "c3d4…7a8b", … }]
    // #endregion
    void token;
}

export function tokenGenericVerify(password: string): void {
    // #region token/generic/verify
    // the password a calendar app sends - accepted only when it was created for the scope caldav
    const token = utility.hook["token/generic/verify"]("caldav", password);
    if (!token) {
        throw utility.status(401, "unauthorized", "wrong app password");
    }
    // → { uuid: "6e2f…", scope: "caldav", resource: "member", resource_uuid: "c7a2…", … } - or null
    // #endregion
}

export async function passkeyDelete(): Promise<void> {
    // #region passkey/delete
    // the member of the session removes one of its passkeys - one of another account throws a 403
    const { resource, uuid } = utility.session.getIssuer();
    await utility.hook["passkey/delete"](resource, uuid, passkeyUuid);
    // → nothing
    // #endregion
}

export async function passkeyGetByResource(): Promise<void> {
    // #region passkey/get-by-resource
    // the passkeys of the member of the session, for a list in its account
    const { resource, uuid } = utility.session.getIssuer();
    const passkey = await utility.hook["passkey/get-by-resource"](resource, uuid);
    // → [{ uuid: "2a7c…", name: "MacBook", device_type: "multiDevice", backed_up: true, transports: ["internal"],
    //     created_at: …, last_used_at: …, … }]
    // #endregion
    void passkey;
}

export async function passkeyLink(): Promise<void> {
    // #region passkey/link
    // the same person has a member and a user of the backend: its passkey of the member signs in the user as well -
    // only ever link accounts of one person
    const copy = await utility.hook["passkey/link"](passkeyUuid, "user", userUuid);
    // → { uuid: "f1e8…", resource: "user", resource_uuid: "…", name: "MacBook", … } - a copy of its own
    // #endregion
    void copy;
}

export async function passkeyRegistrationOptions(): Promise<void> {
    // #region passkey/registration/options
    // the first step of adding a passkey: the options go to the browser, `navigator.credentials.create`, and its
    // answer with the challenge to passkey/registration/verify within 2 minutes
    const { resource, uuid } = utility.session.getIssuer();
    const options = await utility.hook["passkey/registration/options"](resource, uuid);
    // → { challenge: "q3Vb…", rp: { name: "…", id: "example.com" }, user: { … }, excludeCredentials: [ … ],
    //     authenticatorSelection: { residentKey: "required", … }, … }
    // #endregion
    void options;
}

export async function passkeyRegistrationVerify(challenge: string): Promise<void> {
    // #region passkey/registration/verify
    // the second step: the answer of the browser against the challenge of passkey/registration/options
    const { resource, uuid } = utility.session.getIssuer();
    const { public_key, ...passkey } = await utility.hook["passkey/registration/verify"](
        resource,
        uuid,
        challenge,
        credential,
        "MacBook"
    );
    // → { uuid: "2a7c…", name: "MacBook", credential_id: "…", public_key: "…", device_type: "multiDevice", … }
    // #endregion
    void public_key;
    void passkey;
}

export async function twoFactorRecoveryRegenerate(): Promise<void> {
    // #region two_factor/recovery-regenerate
    // new recovery codes - the former ones stop working. show them once, they are stored as hashes
    const { resource, uuid } = utility.session.getIssuer();
    const { recovery_code } = await utility.hook["two_factor/recovery-regenerate"](resource, uuid);
    // → { recovery_code: ["7KQ2M-XW4PA", "B9T3N-HC6RE", …] } - ten of them
    // #endregion
    void recovery_code;
}

export async function twoFactorRemove(): Promise<void> {
    // #region two_factor/remove
    // it checks nothing - the member confirms with a code first
    const { resource, uuid } = utility.session.getIssuer();
    if (await utility.hook["two_factor/verify"](resource, uuid, input.code)) {
        await utility.hook["two_factor/remove"](resource, uuid);
    }
    // → nothing - the next signin with the password asks for no code
    // #endregion
}

export async function twoFactorSetupConfirm(): Promise<void> {
    // #region two_factor/setup-confirm
    // the first code of the authenticator app, after two_factor/setup-start - from now on the signin asks for a code
    const { resource, uuid } = utility.session.getIssuer();
    const { recovery_code } = await utility.hook["two_factor/setup-confirm"](resource, uuid, "482913");
    // → { recovery_code: ["7KQ2M-XW4PA", "B9T3N-HC6RE", …] } - show them once
    // #endregion
    void recovery_code;
}

export async function twoFactorSetupStart(): Promise<void> {
    // #region two_factor/setup-start
    // a new secret for the authenticator app: show the QR code, or the secret to type in. a factor the member had is
    // gone at once - until two_factor/setup-confirm the signin asks for no code
    const { resource, uuid } = utility.session.getIssuer();
    const member = utility.hook["cache/get-resource-by-key"]<Member>(resource, "uuid", uuid);
    const { secret, uri, qr } = await utility.hook["two_factor/setup-start"](resource, uuid, member.email);
    // → { secret: "JBSW Y3DP EHPK 3PXP …", uri: "otpauth://totp/…", qr: "data:image/svg+xml;base64,…" }
    // #endregion
    void secret;
    void uri;
    void qr;
}

export async function twoFactorStatus(): Promise<void> {
    // #region two_factor/status
    // for the security page of the account: whether a code is asked for and how many recovery codes are left
    const { resource, uuid } = utility.session.getIssuer();
    const status = await utility.hook["two_factor/status"](resource, uuid);
    // → { active: true, confirmed_at: …, last_used_at: …, recovery_count: 8 } - or null without a factor
    // #endregion
    void status;
}

export async function twoFactorVerify(): Promise<void> {
    // #region two_factor/verify
    // a code of the authenticator app or a recovery code before a sensitive change - a code counts once
    const { resource, uuid } = utility.session.getIssuer();
    const valid = await utility.hook["two_factor/verify"](resource, uuid, input.code);
    // → true - false for a wrong code or an account without a second factor
    // #endregion
    void valid;
}

export async function passwordResetExecute(): Promise<void> {
    // #region password/reset/execute
    // the form of the link of the reset mail: the new password - every session and member token of the account ends,
    // it is not signed in
    const { issuer, resource } = await utility.hook["password/reset/execute"](input.token, input.password);
    // → { issuer: { uuid: "c7a2…", email: "anna.schmidt@example.com", … }, resource: "member" }
    // #endregion
    void issuer;
    void resource;
}

export async function passwordResetRequest(): Promise<void> {
    // #region password/reset/request
    // a form "forgot password" - it never throws, and the visitor sees the same answer whether the address has an
    // account or not
    await utility.hook["password/reset/request"](utility.session.id, "frontend", input.email, {
        path: "/password-reset",
        expiry_minutes: 30
    });
    // → { sent: true }
    // #endregion
}

export async function passwordResetVerify(): Promise<void> {
    // #region password/reset/verify
    // before the form for the new password is shown - the token is not used up
    try {
        const { issuer } = await utility.hook["password/reset/verify"](input.token);
        // → { issuer: { uuid: "c7a2…", email: "anna.schmidt@example.com", … }, resource: "member", token: { … } }
        void issuer;
    } catch {
        // 403: unknown, used or expired - offer a new mail
    }
    // #endregion
}

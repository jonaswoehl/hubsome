import type {
    Gender,
    ResourceIdentifier,
    ResourceUUID,
    SettingCoreAccessSignup,
    SettingCoreAccessSignupMode,
    Setting
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import { getPathLocal } from "@src/scripts/shared/redirect.js";

import { getResourceAll } from "./member-template.js";

/** what the token config of a pending signup carries */
export interface SignupTokenConfig {
    /** the address the registration was asked for, the only handle on the request before it is redeemed */
    email: string;
    first_name?: string | null | undefined;
    last_name?: string | null | undefined;
    gender_uuid?: ResourceUUID | null | undefined;
    /** where the completed signup sends the browser, mirrors the signin token config */
    redirect?: string | null | undefined;
    /** the language of the visitor, kept with the account for its mails (`mail_locale`) */
    locale?: string | null | undefined;
    [x: string]: any;
}

/** where the link of a signup email points by default */
export const pathUrlDefault = "/signup";

/**
 * builds the link a signup email carries
 */
export function createUrl(token: string, path?: string | null): string {
    const setting = core.cache.core.get<Setting>("setting");
    const url = new URL(getPathLocal(path) ?? pathUrlDefault, setting.core.link.root.url);
    url.searchParams.set("token", token);
    return url.toString();
}

/**
 * the registration mode currently configured for the instance
 */
export function getMode(): SettingCoreAccessSignupMode {
    return (
        core.cache.core.get<Setting>("setting").core.access.frontend.member
            .signup?.mode ?? "disabled"
    );
}

/**
 * whether anyone may sign up right now: a registration mode other than `disabled`, and the frontend access of members
 * switched on - the same as `resolveResource` asks before it takes a signup
 */
export function isOpen(): boolean {
    const member = core.cache.core.get<Setting>("setting")?.core?.access?.frontend?.member;
    return Boolean(member?.active) && (member?.signup?.mode ?? "disabled") !== "disabled";
}

/**
 * every resource a member can register into: the `member` table itself plus every custom resource
 * built on the member template - the same set `session/signin/validate` signs people in from
 */
export function getResourceValid(): ResourceIdentifier[] {
    return getResourceAll();
}

/**
 * resolves the resource a signup is asked for and refuses anything registration is not open on
 */
export function resolveResource(
    resourceCode?: ResourceIdentifier | null
): ResourceIdentifier {
    if (getMode() === "disabled") {
        throw new shared.status.Status(403, "signup is disabled");
    }
    if (
        !core.cache.core.get<Setting>("setting").core.access.frontend.member
            .active
    ) {
        throw new shared.status.Status(403, "frontend access is disabled");
    }
    const resource = resourceCode || "member";
    if (!getResourceValid().includes(resource)) {
        throw new shared.status.Status(403, `${resource} can not be signed up for`);
    }
    return resource;
}

/**
 * the filter rules currently configured for the signup
 */
export function getPolicy(): SettingCoreAccessSignup {
    return core.cache.core.get<Setting>("setting").core.access.frontend.member.signup;
}

/**
 * local parts that belong to a function rather than to a person. read by `block_role_address`
 */
const localPartRole = [
    "abuse",
    "admin",
    "administrator",
    "billing",
    "contact",
    "help",
    "hostmaster",
    "info",
    "mail",
    "mailer-daemon",
    "noreply",
    "no-reply",
    "office",
    "postmaster",
    "root",
    "security",
    "support",
    "sysadmin",
    "webmaster"
];

/**
 * splits an address into its two halves and refuses anything that is not one
 */
function parseAddress(emailAddress: string): { local: string; domain: string } {
    const value = typeof emailAddress === "string" ? emailAddress.trim() : "";
    const at = value.lastIndexOf("@");
    if (at <= 0 || at === value.length - 1 || value.indexOf("@") !== at) {
        throw new shared.status.Status(400, "no valid email address");
    }
    const local = value.slice(0, at).toLowerCase();
    const domain = value.slice(at + 1).toLowerCase();
    // a domain without a dot can not be a public one, and whitespace anywhere means the value was
    // never an address to begin with
    if (!domain.includes(".") || /\s/.test(value)) {
        throw new shared.status.Status(400, "no valid email address");
    }
    return { local, domain };
}

/**
 * whether a domain is covered by one entry of the list
 */
function matchesDomain(domain: string, entry: string, subdomain: boolean): boolean {
    const value = entry.trim().toLowerCase().replace(/^@/, "").replace(/^\.+/, "");
    if (!value) {
        return false;
    }
    return domain === value || (subdomain && domain.endsWith(`.${value}`));
}

/**
 * refuses an address the instance does not accept registrations from
 */
export function assertEmailAllowed(emailAddress: string): void {
    const policy = getPolicy();
    const { local, domain } = parseAddress(emailAddress);

    if (policy?.block_subaddressing && local.includes("+")) {
        throw new shared.status.Status(
            400,
            "an email address with a + tag can not be used to register"
        );
    }

    if (policy?.block_role_address && localPartRole.includes(local)) {
        throw new shared.status.Status(
            400,
            "a shared role address can not be used to register"
        );
    }

    const list = policy?.domain?.list ?? [];
    const subdomain = policy?.domain?.subdomain === true;
    const matches = list.some(item =>
        matchesDomain(domain, item?.value ?? "", subdomain)
    );

    switch (policy?.domain?.mode) {
        case "include":
            // an empty include list lets nobody in
            if (!matches) {
                throw new shared.status.Status(
                    403,
                    "registrations are not open for this email domain"
                );
            }
            break;
        case "exclude":
            if (matches) {
                throw new shared.status.Status(
                    403,
                    "registrations are not open for this email domain"
                );
            }
            break;
    }
}

/**
 * a gender a form just submitted, or null
 */
export function resolveGender(
    genderUuid?: ResourceUUID | null
): ResourceUUID | null {
    if (!genderUuid) {
        return null;
    }
    if (!exists(genderUuid)) {
        throw new shared.status.Status(400, "unknown gender");
    }
    return genderUuid;
}

/**
 * a gender that was validated when the link was handed out and is now being redeemed
 */
export function resolveGenderStored(
    genderUuid?: ResourceUUID | null
): ResourceUUID | null {
    return genderUuid && exists(genderUuid) ? genderUuid : null;
}

/**
 * checks if a given gender uuid is valid
 */
function exists(genderUuid: ResourceUUID): boolean {
    return core.cache.core.get<Gender>("gender")?.some(item => item.uuid === genderUuid) ?? false
}

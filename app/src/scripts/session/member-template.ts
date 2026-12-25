import type {
    Business,
    MemberTemplate,
    Resource,
    ResourceIdentifier,
    SessionIssuer
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

/**
 * every resource that can sign in to the frontend: members themself plus every custom
 * resource built on the member template
 */
export function getResourceAll(): ResourceIdentifier[] {
    const resources =
        core.cache.core.get<Resource>("resource")?.filter(function (item) {
            return item.template === "member";
        }) ?? [];
    return ["member", ...resources.map(item => item.code)];
}

/**
 * wether a resource is a member or a custom resource built on the member template
 */
export function isMemberTemplate(resource: ResourceIdentifier): boolean {
    return getResourceAll().includes(resource);
}

/**
 * whether the business an account belongs to lets it sign in and keep its member tokens: an account of the frontend
 * (a member or a resource on the member template) without a business, or one whose business is active. a user of the
 * backend is not bound to the business it is assigned to. checked next to `active` of the account itself
 */
export function isBusinessActive(resource: ResourceIdentifier, item: object | null | undefined): boolean {
    const businessUuid = (item as { business_uuid?: unknown } | null | undefined)?.business_uuid;
    if (typeof businessUuid !== "string" || !businessUuid || !isMemberTemplate(resource)) {
        return true;
    }
    const business = core.cache.core.get<Business>("business")?.find(entry => entry.uuid === businessUuid);
    return !business || business.active === true;
}

/**
 * the item of a resource on the member template that may act: it exists, is not switched off and its business (if it
 * has one) is active - else null
 */
export function findActiveMember<T extends object>(resource: ResourceIdentifier, uuid: string): T | null {
    const item = core.cache.core.findResourceByKey<T & { active?: boolean }>(resource, "uuid", uuid);
    return item && item.active !== false && isBusinessActive(resource, item) ? item : null;
}

/**
 * the key a signed in issuer is stored under in the session object and the session cache
 */
export function getSessionSlot(resource: ResourceIdentifier): SessionIssuer {
    return isMemberTemplate(resource) ? "member" : (resource as SessionIssuer);
}

/**
 * resolves the account an email address belongs to among all member template resources
 * an address can exist in several of them, the `member` table wins, then the custom resources in the order of the resource cache
 */
export async function findByEmail(
    email: string
): Promise<{ resource: ResourceIdentifier; data: MemberTemplate } | null> {
    for (const resource of getResourceAll()) {
        const uuid = await database.member.data.getUuid(email, resource);
        if (!uuid) {
            continue;
        }
        const data = core.cache.core
            .get<MemberTemplate>(resource)
            ?.find(item => item.uuid === uuid);
        if (data) {
            return { resource, data };
        }
    }
    return null;
}


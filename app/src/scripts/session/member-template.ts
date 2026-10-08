import type {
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


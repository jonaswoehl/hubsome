import type {
    BrowserEnvironment,
    MemberTemplate,
    ResourceIdentifier,
    ResourceUUID,
    Setting,
    User
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

import { getResourceAll as getResourceValidFrontend } from "./member-template.js";

export interface RelyingParty {
    rpID: string;
    rpName: string;
    origin: string;
}

/**
 * derives the WebAuthn relying party configuration from the instances settings
 */
export function getRelyingParty(): RelyingParty {
    const setting = core.cache.core.get<Setting>("setting");
    const { url, name } = setting.core.link.root;
    return {
        rpID: new URL(url).hostname,
        rpName: name,
        origin: url
    };
}

/**
 * every resource a passkey can belong to for the given target: `user` for the backend, the
 * `member` table plus every custom resource built on the member template for the frontend
 */
export function getResourceValid(target: BrowserEnvironment): ResourceIdentifier[] {
    return target === "backend" ? ["user"] : getResourceValidFrontend();
}

/**
 * the target a resource signs in to
 */
export function getTarget(resource: ResourceIdentifier): BrowserEnvironment {
    if (resource === "user") {
        return "backend";
    }
    if (getResourceValidFrontend().includes(resource)) {
        return "frontend";
    }
    throw new shared.status.Status(403, `${resource} can not hold a passkey`);
}

/**
 * the resource a signin challenge of a target is stored under, as the actual resource is only
 * known once the passkey is presented
 */
export function getChallengeResource(target: BrowserEnvironment): ResourceIdentifier {
    return target === "backend" ? "user" : "member";
}

/**
 * resolves the dataset a passkey is (or is about to be) bound to
 */
export function getHolder(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): MemberTemplate | User {
    // throws for anything that is neither a user nor built on the member template
    getTarget(resource);
    try {
        return core.cache.core.getResourceByKey<MemberTemplate | User>(
            resource,
            "uuid",
            resourceUuid
        );
    } catch (error) {
        throw new shared.status.Status(404, `${resource} not found`);
    }
}

import type { Resource, ResourceUUID, Role, Setting, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/**
 * what a user of the backend may reach - by the components of their role (table component, assigned to a role in
 * the backend under roles). the navigation shows the same components, and the
 * administrator role holds all of them.
 *
 * checked twice: for the page, which is what registers its listeners, and for every
 * listener that is triggered - so a listener of a page a user may not open can
 * not be reached either
 *
 * `setting` is the component of the administration: settings, themes (whose extensions run on the server), api
 * keys, backups, roles, scripts, webhooks, resources and fields. a role with it may do everything
 */

/** the components a page of the backend needs - one of them. null: every signed in user */
const pageComponent: Record<string, string[] | null> = {
    "": ["dashboard"],
    me: null,
    // the assistant and the seo page of the ai - what they do to a resource is checked by its component
    ai: ["ai"],
    signin: null,
    setup: null,
    page: ["page"],
    post: ["post"],
    // the tags of pages, posts and articles
    tag: ["page", "post", "article"],
    user: ["user"],
    member: ["member"],
    membership: ["member"],
    business: ["business"],
    article: ["article"],
    order: ["order"],
    payment: ["order"],
    cart: ["cart"],
    promotion: ["promotion"],
    voucher: ["voucher"],
    subscription: ["subscription"],
    file: ["file"]
};

const componentAdministration = "setting";

/** the listeners of the administration - only on its pages, so they need its component wherever they are triggered */
const listenerAdministration = [
    "api/",
    "backup/",
    "currency/",
    "share/",
    "role/",
    "script/",
    "webhook/",
    "mailbox/",
    "ai_instance/",
    "payment_method/",
    "resource/",
    "template/",
    "setting/core/",
    "setting/system/",
    "setting/theme/",
    "file/upload-theme"
];

/** the listeners of a field definition - but those of the media of a field, which every page with fields has */
const listenerField = /^field\/(?!file\/|multi-media\/)/;

/** the codes of the components of the role of a user */
export function getUserComponent(userUuid: ResourceUUID | null | undefined): Set<string> {
    const user = userUuid
        ? core.cache.core.get<User>("user")?.find(item => item.uuid === userUuid)
        : undefined;
    return new Set((user?.role?.component ?? []).map(item => item.code));
}

/**
 * the components the page of the first path segment needs (e.g. `page` of /backend/page/edit). a custom resource
 * needs the group it is shown in, one without a group is open to every user, as the navigation shows it to every
 * one. any other page belongs to the administration
 */
export function getPageComponent(segment: string): string[] | null {
    if (segment in pageComponent) {
        return pageComponent[segment] ?? null;
    }
    const resource = core.cache.core.get<Resource>("resource")?.find(item => item.code === segment);
    if (resource) {
        return resource.backend_component_type ? [resource.backend_component_type] : null;
    }
    return [componentAdministration];
}

function isAllowed(component: Set<string>, required: string[] | null): boolean {
    return required === null || component.has(componentAdministration) || required.some(item => component.has(item));
}

function hasAdministration(roleUuid: ResourceUUID | null | undefined): boolean {
    const role = roleUuid ? core.cache.core.get<Role>("role")?.find(item => item.uuid === roleUuid) : undefined;
    return Boolean(role?.component?.some(item => item.code === componentAdministration));
}

/**
 * throws unless the user may give a user a role or change a user - a role is only assigned with the component of the
 * administration, so the component `user` does not lead to it, and only who holds it changes one who does (their
 * email would let them reset the password)
 */
export function assertUserManageable(
    issuerUuid: ResourceUUID | null | undefined,
    userUuid: ResourceUUID | null,
    roleUuid: ResourceUUID | null | undefined
): void {
    if (getUserComponent(issuerUuid).has(componentAdministration)) {
        return;
    }
    const user = userUuid ? core.cache.core.get<User>("user")?.find(item => item.uuid === userUuid) : undefined;
    if (user && hasAdministration(user.role_uuid)) {
        throw "only a user with the component of the administration may change an administrator";
    }
    if (roleUuid && roleUuid !== user?.role_uuid) {
        throw "only a user with the component of the administration may assign a role";
    }
}

export function isBackendPageAllowed(userUuid: ResourceUUID | null | undefined, segment: string): boolean {
    return isAllowed(getUserComponent(userUuid), getPageComponent(segment));
}

/** 
 * whether the role of a user holds one of the components (or the one of the administration) - null: every user 
 */
export function isBackendComponentAllowed(userUuid: ResourceUUID | null | undefined, required: string[] | null): boolean {
    return isAllowed(getUserComponent(userUuid), required);
}

/**
 * whether a user may trigger a listener - the listeners of the administration need its component, those that act
 * on a resource given as option (e.g. shared/update) the component of the page of that resource
 */
export function isBackendListenerAllowed(
    userUuid: ResourceUUID | null | undefined,
    name: string,
    options: Record<string, unknown> | null | undefined
): boolean {
    // the setup is done once - its listeners do not run after it, whoever triggers them
    if (name.startsWith("setup/")) {
        return !core.cache.core.get<Setting>("setting")?.core.status.setup.complete;
    }
    const component = getUserComponent(userUuid);
    if (listenerAdministration.some(item => name.startsWith(item)) || listenerField.test(name)) {
        return isAllowed(component, [componentAdministration]);
    }
    // the functions of the ai - with the component ai, and on a resource only with the component of its page
    if (name.startsWith("ai/")) {
        if (!isAllowed(component, ["ai"])) {
            return false;
        }
        switch (name) {
            // every tool the assistant runs is checked against the role on its own
            case "ai/assistant":
                return true;
            // the listener leaves out the items of a resource the role does not reach
            case "ai/seo-audit":
                return isAllowed(component, ["page", "post"]);
            // writes the translations of every resource
            case "ai/translate-all":
                return isAllowed(component, [componentAdministration]);
        }
        const resourceAi = options?.resource;
        if (typeof resourceAi === "string" && resourceAi) {
            return isAllowed(component, getPageComponent(resourceAi));
        }
        // the writing assistant works on a text the user enters - the translations of the interface, without a
        // resource, belong to the administration
        return name === "ai/text" || isAllowed(component, [componentAdministration]);
    }
    // but the layout of their own backend, user/config/*
    if (name.startsWith("user/") && !name.startsWith("user/config/")) {
        return isAllowed(component, ["user"]);
    }
    const resource = options?.resource ?? options?.resource_alias;
    if (name.startsWith("shared/") && typeof resource === "string" && resource) {
        return isAllowed(component, getPageComponent(resource));
    }
    return true;
}

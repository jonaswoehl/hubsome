import type { Resource, ResourceUUID, Role, Setting, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { componentAdministration, holdsComponent, settingComponent } from "@src/scripts/database/component/shared.js";

/**
 * what a user of the backend may reach - by the components of their role (table component, assigned to a role in
 * the backend under roles). the navigation shows the same components - an administrator role (see below) needs none
 * of them.
 *
 * checked twice: for the page, which is what registers its listeners, and for every
 * listener that is triggered - so a listener of a page a user may not open can
 * not be reached either
 *
 * `setting` is the component of the settings: without it a role reaches none of them. with it, the components of
 * the kind `setting` (`setting_role`, `setting_core`, …) each grant one entry of the overview of the settings - see
 * settingComponent of the components.
 *
 * an administrator role (`role.administrator`) may do everything, whatever its components - only it assigns roles
 * to users and changes administrators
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

/** the pages of the settings a component of the kind `setting` opens, e.g. `setting/core` → setting_core */
const pageSetting = new Map<string, string[]>();
for (const item of settingComponent) {
    for (const page of item.page) {
        pageSetting.set(page, [...(pageSetting.get(page) ?? []), item.code]);
    }
}
// the tags and memberships are open to the components of their resources as well
for (const [page, component] of Object.entries(pageComponent)) {
    if (component && pageSetting.has(page)) {
        pageComponent[page] = [...new Set([...component, ...(pageSetting.get(page) ?? [])])];
    }
}

/** the overview of the settings - open to a role with `setting` and any of the entries */
const componentSettingAll = settingComponent.map(item => item.code);

/** what only the administration may do - no component grants it on its own */
const requireAdministration: string[] = [];

/**
 * the listeners of the administration - only on its pages, so they need its component (or the one of their entry
 * of the settings) wherever they are triggered
 */
const listenerAdministration = settingComponent.flatMap(item => item.listener);

/** the listeners of a field definition - but those of the media of a field, which every page with fields has */
const listenerField = /^field\/(?!file\/|multi-media\/)/;

/**
 * the components that allow a listener of the administration - every component of the kind `setting` whose listeners
 * it starts with (the most specific ones may grant it next to a broader one, e.g. resource/member-access-update)
 */
function getListenerComponent(name: string): string[] {
    const component = settingComponent
        .filter(item => item.listener.some(listener => name.startsWith(listener)))
        .map(item => item.code);
    if (listenerField.test(name)) {
        component.push("setting_field");
    }
    // tags and memberships are changed by the components of their resources as well
    if (name.startsWith("tag/")) {
        component.push(...(pageComponent.tag ?? []));
    }
    if (name.startsWith("membership/")) {
        component.push(...(pageComponent.membership ?? []));
    }
    return [...new Set(component)];
}

/**
 * the page a path of the backend leads to: its first segment, and for a page below the settings the second one as
 * well (`setting/core`) - e.g. `/setting/core?x=1` → `setting/core`, `/page/edit` → `page`
 */
export function getBackendPageKey(path: string): string {
    const segment = path.split(/[?#]/)[0]?.split("/").filter(Boolean) ?? [];
    const [first = "", second] = segment;
    return first === componentAdministration && second ? `${first}/${second}` : first;
}

type Access = {
    /** the role is an administrator */
    administrator: boolean;
    /** the codes of the components of the role */
    component: Set<string>;
};

function getUser(userUuid: ResourceUUID | null | undefined): User | undefined {
    return userUuid ? core.cache.core.get<User>("user")?.find(item => item.uuid === userUuid) : undefined;
}

function getRole(roleUuid: ResourceUUID | null | undefined): Role | undefined {
    return roleUuid ? core.cache.core.get<Role>("role")?.find(item => item.uuid === roleUuid) : undefined;
}

/**
 * what the role of a user grants
 */
function getUserAccess(userUuid: ResourceUUID | null | undefined): Access {
    const role = getRole(getUser(userUuid)?.role_uuid);
    return {
        administrator: role?.administrator === true,
        component: new Set((role?.component ?? []).map(item => item.code))
    };
}

/** the codes of the components of the role of a user */
export function getUserComponent(userUuid: ResourceUUID | null | undefined): Set<string> {
    return getUserAccess(userUuid).component;
}

/**
 * whether the role of a user is an administrator
 */
export function isUserAdministration(userUuid: ResourceUUID | null | undefined): boolean {
    return getUserAccess(userUuid).administrator;
}

/**
 * the components the page of the first path segment needs (e.g. `page` of /backend/page/edit) - or the page below the
 * settings, see getBackendPageKey (`setting/core`). a custom resource needs the group it is shown in, one without a
 * group is open to every user, as the navigation shows it to every one. any other page belongs to the administration
 */
export function getPageComponent(segment: string): string[] | null {
    if (segment === componentAdministration) {
        return componentSettingAll;
    }
    if (segment in pageComponent) {
        return pageComponent[segment] ?? null;
    }
    const resource = core.cache.core.get<Resource>("resource")?.find(item => item.code === segment);
    if (resource) {
        return resource.backend_component_type ? [resource.backend_component_type] : null;
    }
    return pageSetting.get(segment) ?? requireAdministration;
}

/**
 * null: every user. the administration passes, any other role needs one of the components required
 */
function isAllowed(access: Access, required: string[] | null): boolean {
    return required === null || access.administrator || required.some(item => holdsComponent(access.component, item));
}

function hasAdministration(roleUuid: ResourceUUID | null | undefined): boolean {
    return getRole(roleUuid)?.administrator === true;
}

/**
 * the administrator roles but the one given - one of them is needed, or no one could administrate
 */
function getOtherAdministration(roleUuid: ResourceUUID | null | undefined): Role[] {
    return (core.cache.core.get<Role>("role") ?? []).filter(item => item.administrator === true && item.uuid !== roleUuid);
}

/**
 * throws unless the user may give a user a role or change a user - a role is only assigned by the administration, so
 * the component `user` does not lead to it, and only the administration changes one of it (their email would let them
 * reset the password). an administrator gives themselves no role of the administration away, so they do not lock
 * themselves out
 */
export function assertUserManageable(
    issuerUuid: ResourceUUID | null | undefined,
    userUuid: ResourceUUID | null,
    roleUuid: ResourceUUID | null | undefined
): void {
    const user = getUser(userUuid);
    if (isUserAdministration(issuerUuid)) {
        if (user && user.uuid === issuerUuid && roleUuid && roleUuid !== user.role_uuid && !hasAdministration(roleUuid)) {
            throw "an administrator can not give themselves a role that is not the administration";
        }
        return;
    }
    if (user && hasAdministration(user.role_uuid)) {
        throw "only the administration may change an administrator";
    }
    if (roleUuid && roleUuid !== user?.role_uuid) {
        throw "only the administration may assign a role";
    }
}

/**
 * throws unless the user may change a role, create, duplicate (roleUuid null, with the components of the copy) or
 * delete one (`remove`).
 *
 * who manages the roles without being the administration (by the component setting_role) changes no role of the
 * administration, makes no role one, does not change their own role and grants no component they do not hold
 * themselves - so they give no one more than they have. the administration keeps a role of the administration: it
 * neither takes it from their own role nor from the last one
 */
export function assertRoleManageable(
    issuerUuid: ResourceUUID | null | undefined,
    roleUuid: ResourceUUID | null | undefined,
    change: {
        component?: ResourceUUID[] | null | undefined;
        administrator?: boolean | null | undefined;
        remove?: boolean;
    } = {}
): void {
    const issuer = getUser(issuerUuid);
    const issuerAccess = getUserAccess(issuerUuid);
    const role = getRole(roleUuid);
    const administratorLost = role?.administrator === true && (change.remove === true || change.administrator === false);
    if (issuerAccess.administrator) {
        if (administratorLost && issuer?.role_uuid === role?.uuid) {
            throw "an administrator can not take the flag administrator from their own role";
        }
        if (administratorLost && getOtherAdministration(role?.uuid).length === 0) {
            throw "the last administrator role can not lose the flag";
        }
        return;
    }
    if (role?.administrator === true) {
        throw "only an administrator may change an administrator role";
    }
    if (change.administrator === true) {
        throw "only an administrator may make a role an administrator";
    }
    if (role && issuer?.role_uuid === role.uuid) {
        throw "only the administration may change their own role";
    }
    const held = new Set((role?.component ?? []).map(item => item.uuid));
    const component = core.cache.core.get<{ uuid: string; code: string }>("component") ?? [];
    for (const uuid of change.component ?? []) {
        const code = component.find(item => item.uuid === uuid)?.code;
        if (!held.has(uuid) && (!code || !issuerAccess.component.has(code))) {
            throw `only a user who holds the component ${code ?? uuid} may grant it`;
        }
    }
}

export function isBackendPageAllowed(userUuid: ResourceUUID | null | undefined, segment: string): boolean {
    return isAllowed(getUserAccess(userUuid), getPageComponent(segment));
}

/**
 * whether the role of a user holds one of the components (or is the administration) - null: every user
 */
export function isBackendComponentAllowed(userUuid: ResourceUUID | null | undefined, required: string[] | null): boolean {
    return isAllowed(getUserAccess(userUuid), required);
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
    const component = getUserAccess(userUuid);
    if (listenerAdministration.some(item => name.startsWith(item)) || listenerField.test(name)) {
        return isAllowed(component, getListenerComponent(name));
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
            // writes the missing translations - of the translations of the settings
            case "ai/translate-all":
                return isAllowed(component, ["setting_locale"]);
        }
        const resourceAi = options?.resource;
        if (typeof resourceAi === "string" && resourceAi) {
            return isAllowed(component, getPageComponent(resourceAi));
        }
        // the writing assistant works on a text the user enters - the translations of the interface, without a
        // resource, belong to the translations of the settings
        if (name === "ai/translate-locale" || name === "ai/translate-term") {
            return isAllowed(component, ["setting_locale"]);
        }
        return name === "ai/text" || isAllowed(component, requireAdministration);
    }
    // but the layout of their own backend, user/config/*
    if (name.startsWith("user/") && !name.startsWith("user/config/")) {
        return isAllowed(component, ["user"]);
    }
    // the export of an account - with the component of its resource, the member or a custom one on the member template
    if (name === "member/export") {
        const resourceExport = options?.resource_alias;
        return isAllowed(component, getPageComponent(typeof resourceExport === "string" && resourceExport ? resourceExport : "member"));
    }
    // the versions and the scheduled publication of an item - with the component of its resource
    if (name.startsWith("revision/") || name.startsWith("publication/")) {
        const resourceItem = options?.resource;
        return isAllowed(component, typeof resourceItem === "string" && resourceItem ? getPageComponent(resourceItem) : requireAdministration);
    }
    // the orders and their invoices - only on the page of an order
    if (name.startsWith("order/")) {
        return isAllowed(component, pageComponent.order ?? requireAdministration);
    }
    const resource = options?.resource ?? options?.resource_alias;
    if (name.startsWith("shared/") && typeof resource === "string" && resource) {
        return isAllowed(component, getPageComponent(resource));
    }
    return true;
}

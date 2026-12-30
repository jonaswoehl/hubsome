import type { APIConfigPermission, File, Resource, ResourceUUID, Role, RoleUpdate, Setting, Token, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { componentAdministration, hasComponentPermission, holdsComponent, settingComponent } from "@src/scripts/database/component/shared.js";
import { permissionAction } from "@src/scripts/shared/permission.js";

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
 * a component of the content, the profiles and the sales is held with a permission (`permission` of the component of
 * a role: read, create, update, delete). a page needs the right to read, a listener the one to what it does - see
 * getListenerRequirement
 *
 * an administrator role (`role.administrator`) may do everything, whatever its components - only it assigns roles
 * to users and changes administrators
 */

type Action = keyof APIConfigPermission;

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
    /** the permissions of the components that do not grant everything, by their code */
    permission: Map<string, APIConfigPermission>;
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
        component: new Set((role?.component ?? []).map(item => item.code)),
        permission: new Map(
            (role?.component ?? []).flatMap(item => item.permission && hasComponentPermission(item.code) ? [[item.code, item.permission]] : [])
        )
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
 * null: every user. the administration passes, any other role needs one of the components required - with the right
 * to the action
 */
function isAllowed(access: Access, required: string[] | null, action: Action = "read"): boolean {
    return required === null || access.administrator || required.some(item =>
        holdsComponent(access.component, item) && (access.permission.get(item)?.[action] ?? true)
    );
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
 * administration, makes no role one, does not change their own role and grants no component and no action on one they
 * do not hold themselves - so they give no one more than they have. the administration keeps a role of the
 * administration: it neither takes it from their own role nor from the last one
 */
export function assertRoleManageable(
    issuerUuid: ResourceUUID | null | undefined,
    roleUuid: ResourceUUID | null | undefined,
    change: {
        component?: ResourceUUID[] | null | undefined;
        permission?: RoleUpdate["permission"] | undefined;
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
    const held = new Map((role?.component ?? []).map(item => [item.uuid, item.permission ?? null]));
    const component = core.cache.core.get<{ uuid: string; code: string }>("component") ?? [];
    for (const uuid of change.component ?? []) {
        const code = component.find(item => item.uuid === uuid)?.code;
        if (!held.has(uuid) && (!code || !issuerAccess.component.has(code))) {
            throw `only a user who holds the component ${code ?? uuid} may grant it`;
        }
        if (!code || !hasComponentPermission(code)) {
            continue;
        }
        // left out: what the role has already, everything on a component that is new to it - as the hook role/update
        const given = change.permission?.[uuid];
        const permission = given === undefined ? held.get(uuid) ?? null : given;
        for (const action of permissionAction) {
            const kept = held.has(uuid) && (held.get(uuid)?.[action] ?? true);
            const own = issuerAccess.component.has(code) && (issuerAccess.permission.get(code)?.[action] ?? true);
            if ((permission?.[action] ?? true) && !kept && !own) {
                throw `only a user who may ${action} with the component ${code} may grant it`;
            }
        }
    }
}

/**
 * whether a user may open the page of a resource - or, with another action than to read, do that to its items
 */
export function isBackendPageAllowed(userUuid: ResourceUUID | null | undefined, segment: string, action: Action = "read"): boolean {
    return isAllowed(getUserAccess(userUuid), getPageComponent(segment), action);
}

/**
 * whether the role of a user holds one of the components (or is the administration) - null: every user
 */
export function isBackendComponentAllowed(userUuid: ResourceUUID | null | undefined, required: string[] | null): boolean {
    return isAllowed(getUserAccess(userUuid), required);
}

/** what a listener does, by the last part of its name (`page/duplicate`) - see listenerAction for the others */
const listenerSuffix: Record<string, Action[]> = {
    create: ["create"],
    duplicate: ["create"],
    // an import writes the items that exist already as well
    import: ["create", "update"],
    update: ["update"],
    delete: ["delete"]
};

/** what the listeners do whose name does not say it by its last part */
const listenerAction: Record<string, Action[]> = {
    "initialize/adopt": ["update"],
    "initialize/compare": ["read"],
    "initialize/dismiss": ["update"],
    "member/export": ["read"],
    "order/cancel": ["update"],
    "order/cancel-invoice": ["update"],
    "order/create-invoice": ["update"],
    "order/download-invoice": ["read"],
    "order/update-status": ["update"],
    "publication/schedule": ["update"],
    "revision/compare": ["read"],
    "revision/load": ["read"],
    "revision/restore": ["update"],
    "shared/export": ["read"],
    "shared/identifier/validate": ["read"],
    "shared/preview-content": ["read"],
    "shared/preview-item": ["read"],
    "shared/slug/validate": ["read"],
    "subscription/cancel": ["update"],
    "subscription/sync": ["update"],
    // the media, the preview links and the second factor belong to an item - to change them is to change it
    "field/file/initialize": ["update"],
    "field/multi-media/delete": ["update"],
    "file/create-file-directory": ["create"],
    "file/create-media-directory": ["update"],
    "file/delete-media": ["update"],
    "file/upload-file": ["create"],
    "file/upload-media": ["update"],
    "token/create": ["update"],
    "token/delete": ["update"],
    "two-factor/reset": ["update"]
};

/**
 * the listeners every user may trigger: their own account, background jobs (each checks whose it is) and backend, the
 * signin and what only changes the view
 */
const listenerOpen = /^(?:me\/|background_job\/|passkey\/|signin\/|user\/config\/|setting\/backend\/|shared\/pagination\/|(?:shared\/(?:search|set)|file\/(?:navigate-browser|render-information))$)/;

/** the resources with listeners of their own, e.g. `page/update` */
const listenerResource = ["article", "business", "member", "order", "page", "post", "promotion", "subscription", "user", "voucher"];

/** what a listener needs: one of the components (null: every user), with the right to each of the actions */
export type ListenerRequirement = {
    component: string[] | null;
    action: Action[];
};

/**
 * the components of the item a file belongs to - a media lies in the directory of its item (`/page/<uuid>/cover`),
 * those of the instance (favicon, banner) in `/core`
 */
function getFileComponent(file: Pick<File, "kind" | "path"> | null | undefined): string[] | null {
    if (file?.kind === "file") {
        return getPageComponent("file");
    }
    const resource = file?.kind === "media" ? file.path.split("/").filter(Boolean)[0] : null;
    if (!resource) {
        return requireAdministration;
    }
    return resource === "core" ? ["setting_core"] : getPageComponent(resource);
}

/**
 * what a listener needs - the listeners of the administration the component of their entry of the settings, those that
 * act on an item the component of its resource. null: the listener is not known here, so only the administration may
 * trigger it - a new one is added above, see the test backend-access
 */
export function getListenerRequirement(name: string, options: Record<string, unknown> | null | undefined): ListenerRequirement | null {
    if (listenerOpen.test(name)) {
        return { component: null, action: ["read"] };
    }
    const action = listenerAction[name] ?? listenerSuffix[name.split("/").at(-1) ?? ""];
    if (listenerAdministration.some(item => name.startsWith(item)) || listenerField.test(name)) {
        return { component: getListenerComponent(name), action: action ?? ["update"] };
    }
    // rebuilds a cache - on the page setting/core
    if (name === "core/cache/initialize-resource") {
        return { component: ["setting_core"], action: ["update"] };
    }
    if (!action) {
        return null;
    }
    const [first = ""] = name.split("/");
    const resource = typeof options?.resource === "string" && options.resource ? options.resource : null;
    const resourceAlias = typeof options?.resource_alias === "string" && options.resource_alias ? options.resource_alias : null;
    const toComponent = (code: string | null) => code ? getPageComponent(code) : requireAdministration;
    // an item of a custom resource on the member or the page template is named by its alias
    if (first === "member" || name === "page/delete") {
        return { component: getPageComponent(resourceAlias ?? first), action };
    }
    if (listenerResource.includes(first)) {
        return { component: getPageComponent(first), action };
    }
    switch (name) {
        case "file/create-file-directory":
        case "file/upload-file":
            return { component: getPageComponent("file"), action };
        // a media is a part of its item - deleting it changes the item
        case "file/delete": {
            const file = core.cache.core.get<File>("file")?.find(item => item.uuid === options?.uuid);
            return { component: getFileComponent(file), action: file?.kind === "media" ? ["update"] : action };
        }
        case "file/update":
            return { component: getFileComponent(options?.file as File | undefined), action };
        case "file/delete-media":
        case "file/upload-media":
            return {
                component: options?.type === "favicon" || options?.type === "banner" ? ["setting_core"] : toComponent(resourceAlias ?? resource),
                action
            };
        // its option `resource` is the item itself
        case "field/file/initialize":
            return { component: toComponent((options?.field as { resource?: string } | undefined)?.resource ?? null), action };
        case "token/delete":
            return { component: toComponent(core.cache.core.get<Token>("token")?.find(item => item.uuid === options?.uuid)?.resource ?? null), action };
        // these take the resource itself, `resource` names the template of a custom one next to `resource_alias`
        case "shared/create":
        case "shared/delete":
        case "shared/duplicate":
        case "shared/export":
        case "shared/preview-item":
        case "shared/update":
            return { component: toComponent(resourceAlias ?? resource), action };
        // they only check a value - without a resource (the slug) nothing of one is told
        case "shared/identifier/validate":
        case "shared/slug/validate":
            return { component: resource ? getPageComponent(resource) : null, action };
    }
    return { component: toComponent(resource), action };
}

/**
 * whether a user may trigger a listener - the listeners of the administration need its component, those that act
 * on an item the component of its resource with the right to what they do. the helper `on` asks it as well, so a page
 * registers no listener its user may not trigger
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
    const access = getUserAccess(userUuid);
    // the functions of the ai - with the component ai, and on a resource only with the component of its page
    if (name.startsWith("ai/")) {
        if (!isAllowed(access, ["ai"])) {
            return false;
        }
        switch (name) {
            // every tool the assistant runs is checked against the role on its own
            case "ai/assistant":
            // only shows the page anew
            case "ai/refresh":
                return true;
            // the listener leaves out the items of a resource the role may not change
            case "ai/seo-audit":
                return isAllowed(access, ["page", "post"]);
            // writes the missing translations - of the translations of the settings
            case "ai/translate-all":
                return isAllowed(access, ["setting_locale"]);
        }
        const resourceAi = options?.resource;
        // they write for an item, so only for who may change it
        if (typeof resourceAi === "string" && resourceAi) {
            return isAllowed(access, getPageComponent(resourceAi), "update");
        }
        // the writing assistant works on a text the user enters - the translations of the interface, without a
        // resource, belong to the translations of the settings
        if (name === "ai/translate-locale" || name === "ai/translate-term") {
            return isAllowed(access, ["setting_locale"]);
        }
        return name === "ai/text" || access.administrator;
    }
    const requirement = getListenerRequirement(name, options);
    if (!requirement) {
        return access.administrator;
    }
    return requirement.action.every(action => isAllowed(access, requirement.component, action));
}

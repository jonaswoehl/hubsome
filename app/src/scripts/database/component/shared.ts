import type { Component, ComponentRaw, ComponentType } from "@types";

export const typeValid: ComponentType[] = ["content", "profile", "sales"];

/**
 * the code of the component of the settings: without it a role reaches no setting, with it the settings of the
 * components of the kind `setting` it holds. an administrator role (`role.administrator`) needs neither
 */
export const componentAdministration = "setting";

/** the prefix of the code of a component of the kind `setting` */
export const componentSettingPrefix = "setting_";

export type SettingComponentDefinition = {
    /** the code of the component, always with the prefix `setting_` */
    code: string;
    name: string;
    /** the pages of the backend it opens - their first segment, or `setting/<page>` for a page below the settings */
    page: string[];
    /** the listeners it may trigger - the start of their name */
    listener: string[];
};

/**
 * the entries of the overview of the settings (views/site/setting/index.hbs) as components of the kind `setting`: a
 * role with the component `setting` changes the settings of those it holds. they are no entry of the navigation and
 * grant nothing without the component `setting`
 */
export const settingComponent: SettingComponentDefinition[] = [
    // contents
    { code: "setting_navigation", name: "Navigation", page: ["navigation"], listener: ["navigation/"] },
    { code: "setting_collection", name: "Collection", page: ["collection"], listener: ["collection/"] },
    { code: "setting_country", name: "Countries", page: ["country"], listener: ["country/"] },
    // its translations by the ai need the component ai as well - see the access of the backend
    { code: "setting_locale", name: "Translations", page: ["locale"], listener: ["locale/"] },
    { code: "setting_cookie", name: "Cookies", page: ["cookie"], listener: ["cookie/"] },
    { code: "setting_script", name: "Scripts", page: ["script"], listener: ["script/"] },
    { code: "setting_api", name: "API", page: ["api"], listener: ["api/"] },
    { code: "setting_share", name: "Share links", page: ["share"], listener: ["share/"] },
    { code: "setting_webhook", name: "Webhooks", page: ["webhook"], listener: ["webhook/"] },
    // payments
    { code: "setting_payment_method", name: "Payment methods", page: ["payment_method"], listener: ["payment_method/"] },
    { code: "setting_unit", name: "Units", page: ["unit"], listener: ["unit/"] },
    { code: "setting_currency", name: "Currencies", page: ["currency"], listener: ["currency/"] },
    { code: "setting_tax_rate", name: "Tax rates", page: ["tax_rate"], listener: ["tax_rate/"] },
    // customization
    { code: "setting_resource", name: "Resources", page: ["resource"], listener: ["resource/"] },
    // the listeners of a field definition are matched by the access of the backend (all of field/ but the media)
    { code: "setting_field", name: "Fields", page: ["field"], listener: [] },
    { code: "setting_global", name: "Variables", page: ["global"], listener: ["global/"] },
    { code: "setting_template", name: "Templates", page: ["template", "setting/email"], listener: ["template/", "email/"] },
    // categorization
    { code: "setting_tag", name: "Tags", page: ["tag"], listener: ["tag/"] },
    { code: "setting_membership", name: "Memberships", page: ["membership"], listener: ["membership/"] },
    { code: "setting_role", name: "Roles", page: ["role"], listener: ["role/"] },
    { code: "setting_policy", name: "Policies", page: ["policy"], listener: ["policy/"] },
    { code: "setting_member_access", name: "Member access", page: ["member-access"], listener: ["resource/member-access-update"] },
    // settings
    { code: "setting_theme", name: "Theme", page: ["setting/theme"], listener: ["setting/theme/", "file/upload-theme"] },
    { code: "setting_mailbox", name: "Mailboxes", page: ["mailbox"], listener: ["mailbox/"] },
    { code: "setting_ai_instance", name: "AI instances", page: ["ai_instance"], listener: ["ai_instance/"] },
    { code: "setting_backup", name: "Data backup", page: ["backup"], listener: ["backup/"] },
    { code: "setting_core", name: "System", page: ["setting/core"], listener: ["setting/core/"] },
    { code: "setting_system", name: "System information", page: ["setting/system"], listener: ["setting/system/", "schedule_job/"] }
];

/**
 * whether the codes of the components of a role hold a component - one of the kind `setting` only with `setting`
 */
export function holdsComponent(code: Set<string>, required: string): boolean {
    if (required.startsWith(componentSettingPrefix) && !code.has(componentAdministration)) {
        return false;
    }
    return code.has(required);
}

/** the components whose resources a role may be given single actions of - the others are held as a whole */
const componentWhole = ["dashboard", "ai", componentAdministration];

/**
 * whether a role holds a component with a permission (read, create, update, delete) - not the settings, the dashboard
 * and the ai, which are no list of items
 */
export function hasComponentPermission(code: string): boolean {
    return !componentWhole.includes(code) && !code.startsWith(componentSettingPrefix);
}

export function extend(componentItem: ComponentRaw): Component {
    componentItem._resource = "component";
    return componentItem as Component;
}

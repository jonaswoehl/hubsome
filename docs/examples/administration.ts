// the examples of the hooks of the administration for docs/hooks.md - checked by the compiler (npm run docs:examples),
// never run. what lies between `// #region <hook>` and `// #endregion` is shown with the hook, the comment `// →` is
// what it returns
import type {
    API,
    Backup,
    BackupDataset,
    Cookie,
    ContextShared,
    Country,
    Mailbox,
    ResourceUUID,
    Role,
    Script,
    Tag,
    Theme,
    User,
    Webhook
} from "@hubsome/types";

import fs from "node:fs/promises";
import path from "node:path";

declare const utility: ContextShared;
declare const roleUuid: ResourceUUID;
declare const businessUuid: ResourceUUID;
declare const userUuid: ResourceUUID;
declare const memberUuid: ResourceUUID;
declare const apiUuid: ResourceUUID;
declare const webhookUuid: ResourceUUID;
declare const mailboxUuid: ResourceUUID;
declare const scriptUuid: ResourceUUID;
declare const cookieUuid: ResourceUUID;
declare const pageUuid: ResourceUUID;
declare const backupUuid: ResourceUUID;
declare const articleUuidArray: ResourceUUID[];

// ----------
// users and roles
// ----------

export async function userCreate(): Promise<void> {
    // #region user/create
    // a user of the backend with the role editor, of the business businessUuid
    const user = await utility.hook["user/create"]({
        first_name: "Mia",
        last_name: "Keller",
        email: "mia.keller@example.com",
        role_uuid: roleUuid,
        business_uuid: businessUuid,
        active: true
    });
    // → { uuid: "c2a7…", first_name: "Mia", email: "mia.keller@example.com", active: true, has_password: false,
    //     has_two_factor: false, role: { code: "editor", … }, business: { … }, … }
    // #endregion
    void (user satisfies User);
}

export async function userUpdate(): Promise<void> {
    // #region user/update
    // the user moves to another role - the whole user is passed, what is left out is emptied (gender, business) or
    // false (active). the password and `config` stay as they are
    const user = utility.hook["cache/get-resource-by-key"]<User>("user", "email", "mia.keller@example.com");
    const updated = await utility.hook["user/update"]({
        uuid: user.uuid,
        gender_uuid: user.gender_uuid,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        business_uuid: user.business_uuid,
        role_uuid: roleUuid,
        active: user.active,
        updated_by: utility.session.getIssuer().uuid
    });
    // → { uuid: "c2a7…", role_uuid: "…", role: { code: "admin", … }, … }
    // #endregion
    void (updated satisfies User);
}

export async function userDelete(): Promise<void> {
    // #region user/delete
    // the user leaves - its passkeys, its two-factor authentication and its media are deleted with it
    await utility.hook["user/delete"](userUuid);
    // → nothing
    // #endregion
}

export async function roleCreate(): Promise<void> {
    // #region role/create
    // a role without any component - role/update gives it the components of the backend it may open
    const role = await utility.hook["role/create"]({
        code: "shop_manager",
        name: "Shop manager"
    });
    // → { uuid: "41de…", code: "shop_manager", name: "Shop manager", component: [], user: [], … }
    // #endregion
    void (role satisfies Role);
}

export async function roleUpdate(componentUuid: ResourceUUID): Promise<void> {
    // #region role/update
    // one more component for the role - `component` replaces the components of the role, so the ones it has are
    // passed along: left out, the role keeps none
    const role = utility.hook["cache/get-resource-by-key"]<Role>("role", "uuid", roleUuid);
    const updated = await utility.hook["role/update"]({
        uuid: role.uuid,
        code: role.code,
        name: role.name,
        component: [...role.component.map(item => item.uuid), componentUuid],
        updated_by: utility.session.getIssuer().uuid
    });
    // → { uuid: "41de…", code: "shop_manager", component: [{ uuid: "…", code: "article", … }, …], … }
    // #endregion
    void (updated satisfies Role);
}

export async function roleDelete(): Promise<void> {
    // #region role/delete
    await utility.hook["role/delete"](roleUuid);
    // → nothing
    // #endregion
}

// ----------
// api keys and webhooks
// ----------

export async function apiCreate(): Promise<void> {
    // #region api/create
    // a key for the app of a member: it acts for that member and starts with the default configuration - the token
    // to send with the requests is created on its own with token/access/create, which shows it once
    const api = await utility.hook["api/create"]({
        name: "Mobile app",
        description: "The app of the club for iOS and Android",
        rate_limit: 120,
        resource: "member",
        resource_uuid: memberUuid,
        active: true
    });
    // → { uuid: "8b51…", name: "Mobile app", resource: "member", active: true,
    //     config: { access: { permission: { … } }, property: { … }, resource: { page: { … }, … } }, token: [], … }
    // #endregion
    void (api satisfies API);
}

export async function apiUpdate(): Promise<void> {
    // #region api/update
    // the key may read the pages, but no longer change them - the whole key is passed: `config` is required, and the
    // lists of items the key is limited to are replaced, so the pages it is limited to are passed along
    const api = utility.hook["cache/get-resource-by-key"]<API>("api", "uuid", apiUuid);
    const config = structuredClone(api.config);
    const page = config.resource["page"];
    if (page) {
        page.permission = { create: false, read: true, update: false, delete: false };
    }
    const updated = await utility.hook["api/update"]({
        uuid: api.uuid,
        name: api.name,
        description: api.description,
        rate_limit: api.rate_limit,
        resource: api.resource,
        resource_uuid: api.resource_uuid,
        active: api.active,
        config,
        page: api.page.map(item => item.uuid),
        updated_by: utility.session.getIssuer().uuid
    });
    // → { uuid: "8b51…", config: { resource: { page: { permission: { read: true, update: false, … }, … }, … } }, … }
    // #endregion
    void (updated satisfies API);
}

export async function apiDelete(): Promise<void> {
    // #region api/delete
    // the key and its access tokens - every request with one of them is refused from now on
    await utility.hook["api/delete"](apiUuid);
    // → nothing
    // #endregion
}

export async function webhookCreate(): Promise<void> {
    // #region webhook/create
    // a webhook that tells another service about every change of a page and every new order - signed with a secret
    // of its own, which the item returned does not carry
    const webhook = await utility.hook["webhook/create"]({
        name: "Search index",
        description: "Keeps the search of the app up to date",
        url: "https://hooks.example.com/hubsome",
        event: ["page.*", "order.create"],
        active: true
    });
    // → { uuid: "f0c3…", name: "Search index", url: "https://hooks.example.com/hubsome", method: "post",
    //     event: ["page.*", "order.create"], secret_hint: "a1b2…f9e0", active: true, … }
    // #endregion
    void (webhook satisfies Webhook);
}

export async function webhookUpdate(): Promise<void> {
    // #region webhook/update
    // the webhook pauses - the whole webhook is passed, a field left out is emptied or set to its default
    const webhook = utility.hook["cache/get-resource-by-key"]<Webhook>("webhook", "uuid", webhookUuid);
    const updated = await utility.hook["webhook/update"]({
        uuid: webhook.uuid,
        name: webhook.name,
        description: webhook.description,
        url: webhook.url,
        method: webhook.method,
        event: webhook.event,
        active: false,
        updated_by: utility.session.getIssuer().uuid
    });
    // → { uuid: "f0c3…", name: "Search index", active: false, … }
    // #endregion
    void (updated satisfies Webhook);
}

export async function webhookSecretRegenerate(): Promise<void> {
    // #region webhook/secret-regenerate
    // a new secret, e.g. after the old one leaked - every delivery from now on is signed with it, so the receiving
    // service needs it at once
    const secret = await utility.hook["webhook/secret-regenerate"](webhookUuid, utility.session.getIssuer().uuid);
    // → "Xk9…" - a token of 32 characters, the only time the secret is shown in full
    // #endregion
    void secret;
}

export async function webhookTest(): Promise<void> {
    // #region webhook/test
    // a delivery of the event webhook.test, to see whether the receiving service answers - once, without retries
    const result = await utility.hook["webhook/test"](webhookUuid, utility.session.getIssuer().uuid);
    if (!result.success) {
        console.log(`the webhook failed with ${result.status ?? "no answer"}: ${result.error}`);
    }
    // → { success: true, status: 200, error: null, attempt: 1, duration: 184 }
    // #endregion
}

export async function webhookDelete(): Promise<void> {
    // #region webhook/delete
    // the webhook and the log of its deliveries
    await utility.hook["webhook/delete"](webhookUuid);
    // → nothing
    // #endregion
}

// ----------
// mailboxes, scripts and cookies
// ----------

export async function mailboxCreate(): Promise<void> {
    // #region mailbox/create
    // a mailbox the emails of the website are sent from - its password is stored encrypted. to make it the default
    // mailbox, use mailbox/update: only that takes the default from the current one
    const mailbox = await utility.hook["mailbox/create"]({
        title: "Newsletter",
        description: "Sends the newsletter",
        name: "Example Club",
        email: "newsletter@example.com",
        server: "smtp.example.com",
        user: "newsletter@example.com",
        password: "<password>",
        port: 465,
        secure: true,
        active: true
    });
    // → { uuid: "6e9a…", title: "Newsletter", email: "newsletter@example.com", port: 465, secure: true,
    //     default: false, active: true, … }
    // #endregion
    void (mailbox satisfies Mailbox);
}

export async function mailboxUpdate(): Promise<void> {
    // #region mailbox/update
    // the mailbox becomes the default one - the whole mailbox is passed: without `password` the stored one is removed,
    // and `port`, `secure` and `active` are reset when left out
    const updated = await utility.hook["mailbox/update"]({
        uuid: mailboxUuid,
        title: "Newsletter",
        description: "Sends the newsletter",
        name: "Example Club",
        email: "newsletter@example.com",
        server: "smtp.example.com",
        user: "newsletter@example.com",
        password: "<password>",
        port: 465,
        secure: true,
        default: true,
        active: true,
        updated_by: utility.session.getIssuer().uuid
    });
    // → { uuid: "6e9a…", title: "Newsletter", default: true, … }
    // #endregion
    void (updated satisfies Mailbox);
}

export async function mailboxDelete(): Promise<void> {
    // #region mailbox/delete
    // if it was the default mailbox, another one becomes the default - the last mailbox can not be deleted
    await utility.hook["mailbox/delete"](mailboxUuid);
    // → nothing
    // #endregion
}

export async function scriptCreate(): Promise<void> {
    // #region script/create
    // a script the pages load from another server - the cookies it needs and the pages it is on are set with
    // script/update
    const script = await utility.hook["script/create"]({
        name: "Analytics",
        code: "analytics",
        description: "Counts the visits of the website",
        type: "source",
        source: "https://analytics.example.com/script.js",
        defer: true,
        position: "head",
        active: true
    });
    // → { uuid: "2b7d…", code: "analytics", type: "source", position: "head", cookie: [], page: [], … }
    // #endregion
    void (script satisfies Script);
}

export async function scriptUpdate(): Promise<void> {
    // #region script/update
    // the script runs only once the visitor agreed to the cookie analytics, and only on one page - the whole script
    // is passed: `cookie` and `page` replace the ones it has, left out it has none
    const updated = await utility.hook["script/update"]({
        uuid: scriptUuid,
        name: "Analytics",
        code: "analytics",
        description: "Counts the visits of the website",
        type: "source",
        source: "https://analytics.example.com/script.js",
        defer: true,
        position: "head",
        active: true,
        cookie: [cookieUuid],
        page: [pageUuid],
        updated_by: utility.session.getIssuer().uuid
    });
    // → { uuid: "2b7d…", code: "analytics", cookie: [{ code: "analytics", type: "performance", … }],
    //     page: [{ slug: "about", … }], … }
    // #endregion
    void (updated satisfies Script);
}

export async function scriptDelete(): Promise<void> {
    // #region script/delete
    await utility.hook["script/delete"](scriptUuid);
    // → nothing
    // #endregion
}

export async function cookieCreate(): Promise<void> {
    // #region cookie/create
    // a cookie the banner offers - `necessary: true` would set it without asking
    const cookie = await utility.hook["cookie/create"]({
        code: "analytics",
        type: "performance",
        name: "Analytics",
        description: "Counts the visits of the website, without knowing who you are.",
        business_uuid: businessUuid,
        necessary: false,
        active: true
    });
    // → { uuid: "93fa…", code: "analytics", type: "performance", necessary: false, active: true, … }
    // #endregion
    void (cookie satisfies Cookie);
}

export async function cookieUpdate(): Promise<void> {
    // #region cookie/update
    // the cookie is no longer offered - the whole cookie is passed: `description` and `business_uuid` left out
    // become empty, `necessary` and `active` false
    const updated = await utility.hook["cookie/update"]({
        uuid: cookieUuid,
        code: "analytics",
        type: "performance",
        name: "Analytics",
        description: "Counts the visits of the website, without knowing who you are.",
        business_uuid: businessUuid,
        necessary: false,
        active: false,
        updated_by: utility.session.getIssuer().uuid
    });
    // → { uuid: "93fa…", code: "analytics", active: false, … }
    // #endregion
    void (updated satisfies Cookie);
}

export async function cookieDelete(): Promise<void> {
    // #region cookie/delete
    await utility.hook["cookie/delete"](cookieUuid);
    // → nothing
    // #endregion
}

export async function cookieConsent(): Promise<void> {
    // #region cookie/consent
    // a banner of a theme: the visitor of the session agreed to the cookies of the type functional - the required
    // cookies are added by the hook, cookies that are not active are left out
    const cookie = utility.hook["cache/get-resource"]<Cookie>("cookie") ?? [];
    const chosen = cookie.filter(item => item.active && item.type === "functional").map(item => item.uuid);
    await utility.hook["cookie/consent"](utility.session.id, chosen);
    // → nothing - the session has the choice at once, the scripts follow on the next page
    // #endregion
}

// ----------
// settings
// ----------

export async function settingCoreUpdateAccess(): Promise<void> {
    // #region setting/core/update-access
    // the website goes into the private mode while it is built: only who knows one of the passwords sees it. the
    // whole setting is passed, the passwords in plain text - they are stored encrypted
    const access = await utility.hook["setting/core/update-access"](
        {
            frontend: {
                member: {
                    active: true,
                    filter: null,
                    signup: {
                        mode: "approval",
                        domain: { mode: "include", subdomain: false, list: [{ value: "example.com" }] },
                        block_subaddressing: true,
                        block_role_address: true
                    }
                }
            },
            backend: {
                user: { active: true, filter: null }
            },
            private: {
                active: true,
                password: [{ value: "<password>", description: "for the agency" }]
            }
        },
        utility.session.getIssuer().uuid
    );
    // → { frontend: { member: { active: true, signup: { mode: "approval", … }, … } }, backend: { … },
    //     private: { active: true, password: [{ value: "…", description: "for the agency" }] } }
    // #endregion
    void access;
}

export async function settingCoreUpdateBrand(): Promise<void> {
    // #region setting/core/update-brand
    // the business the website belongs to - its name and address are the brand of the website
    const brand = await utility.hook["setting/core/update-brand"]({ business: { uuid: businessUuid } });
    // → { business: { uuid: "…" } }
    // #endregion
    void brand;
}

export async function settingCoreUpdateImage(): Promise<void> {
    // #region setting/core/update-image
    // the sizes every image of the media is made in - the name is the suffix of the files (`avatar_small.webp`), a
    // size without a width or a height keeps the proportions. every image is made again, which takes a while
    const size = await utility.hook["setting/core/update-image"](
        [
            { name: "small", width: 480, height: null },
            { name: "medium", width: 1024, height: null },
            { name: "large", width: 1920, height: null },
            { name: "square", width: 400, height: 400 }
        ],
        utility.session.getIssuer().uuid
    );
    // → [{ name: "small", width: 480, height: null }, …]
    // #endregion
    void size;
}

export async function settingCoreUpdateArticle(): Promise<void> {
    // #region setting/core/update-article
    // variants no longer take over what they leave empty from their parent article
    const article = await utility.hook["setting/core/update-article"](
        { relationship: { parent: { inherit: false, overwrite: false } } },
        utility.session.getIssuer().uuid
    );
    // → { relationship: { parent: { inherit: false, overwrite: false } } }
    // #endregion
    void article;
}

export async function settingCoreUpdateMaintenance(): Promise<void> {
    // #region setting/core/update-maintenance
    // the website answers 503 with the view maintenance of the theme - signed in to the backend, it stays visible
    const maintenance = await utility.hook["setting/core/update-maintenance"](
        { active: true, message: "We are moving to a new server and are back at 14:00." },
        utility.session.getIssuer().uuid
    );
    // → { active: true, message: "We are moving to a new server and are back at 14:00." }
    // #endregion
    void maintenance;
}

export async function settingCoreUpdateOrder(): Promise<void> {
    // #region setting/core/update-order
    // order numbers by year from now on - starting at 1 every new year - and a copy of every new order to the shop team
    const order = await utility.hook["setting/core/update-order"](
        {
            reference: { pattern: "SHOP-{{year}}-{{number}}", next: 1, digits: 5, reset: "year" },
            mail: { customer: true, notify: "shop@example.com" }
        },
        utility.session.getIssuer().uuid
    );
    // → { reference: { pattern: "SHOP-{{year}}-{{number}}", next: 1, digits: 5, reset: "year", period: "2026" },
    //     mail: { customer: true, notify: "shop@example.com" } } - the next order is SHOP-2026-00001
    // #endregion
    void order;
}

export async function settingCoreUpdateRouter(): Promise<void> {
    // #region setting/core/update-router
    // the list given replaces the stored one: an old address that moved for good, and a path that leads to another
    // website for now. the automatic redirects of changed addresses are switched on
    const routerUpdated = await utility.hook["setting/core/update-router"](
        {
            active: true,
            automatic: { active: true, http_status: 301 },
            routes: [
                { url_source: "/about-us", url_target: "/team", http_status: 301, active: true },
                { url_source: "/shop", url_target: "https://shop.example.com", http_status: 302, active: true }
            ]
        },
        utility.session.getIssuer().uuid
    );
    // → { active: true, automatic: { active: true, http_status: 301 }, routes: [{ url_source: "/about-us", … }, …] }
    // #endregion
    void routerUpdated;
}

export async function settingCoreUpdateLanguage(): Promise<void> {
    // #region setting/core/update-language
    // the website in german and english, german the default - the language is the first part of every address
    // (`/en/about`)
    const country = utility.hook["cache/get-resource"]<Country>("country") ?? [];
    const available = ["DE", "GB"]
        .map(code => country.find(item => item.iso_code_a2 === code)?.uuid)
        .filter((uuid): uuid is ResourceUUID => Boolean(uuid));
    const language = await utility.hook["setting/core/update-language"]({ available, method: "parameter" });
    // → { available: [{ iso_code_a2: "DE", language: "de", … }, { iso_code_a2: "GB", … }], method: "parameter" }
    // #endregion
    void language;
}

export async function settingCoreUpdateLink(): Promise<void> {
    // #region setting/core/update-link
    // the name and the address of the website, and the backend under /admin - the backend moves there at once
    const link = await utility.hook["setting/core/update-link"]({
        root: { name: "Example Club", url: "https://www.example.com" },
        backend: { namespace: "admin" }
    });
    // → { root: { name: "Example Club", url: "https://www.example.com" }, backend: { namespace: "admin" } }
    // #endregion
    void link;
}

export async function settingCoreUpdateLinkage(): Promise<void> {
    // #region setting/core/update-linkage
    // the shop reads from this instance with the API key apiUuid, and this instance reads from the archive with the
    // token the archive created for it. a new client gets a new access token - returned in plain text this once, to
    // hand it to the other instance. `token_uuid` and `token` of a client are set by the hook
    const { linkage, token_created } = await utility.hook["setting/core/update-linkage"](
        {
            client: [{ domain: "shop.example.com", api_uuid: apiUuid, token_uuid: null, token: null, active: true }],
            server: [{ domain: "archive.example.com", token: "<token of the archive>", overwrite: false, active: true }]
        },
        utility.session.getIssuer().uuid
    );
    // → linkage: { client: [{ domain: "shop.example.com", api: { … }, … }], server: [ … ] },
    //   token_created: [{ domain: "shop.example.com", token_uuid: "…", token: "…" }]
    // #endregion
    void linkage;
    void token_created;
}

export async function settingCoreUpdateSeo(): Promise<void> {
    // #region setting/core/update-seo
    // the robots.txt keeps the crawlers out of /intern, the website offers /llms.txt and its ai catalog - the whole
    // setting is passed
    const seo = await utility.hook["setting/core/update-seo"](
        {
            robots: {
                rules: [{ user_agent: "*", allow: ["/"], disallow: ["/intern"] }]
            },
            ai: {
                llms: { active: true, summary: "The club for rowing in Berlin since 1898" },
                catalog: { active: true, mcp: false }
            }
        },
        utility.session.getIssuer().uuid
    );
    // → { robots: { rules: [{ user_agent: "*", … }] }, ai: { llms: { active: true, … }, catalog: { … } } }
    // #endregion
    void seo;
}

export async function settingCoreUpdateSocial(): Promise<void> {
    // #region setting/core/update-social
    // the profiles of the website - every one of them is passed
    const social = await utility.hook["setting/core/update-social"]({
        facebook: { url: "https://www.facebook.com/exampleclub" },
        linkedin: { url: "https://www.linkedin.com/company/exampleclub" },
        youtube: { url: "https://www.youtube.com/@exampleclub" },
        website: { url: "https://www.example.com" }
    });
    // → { facebook: { url: "https://www.facebook.com/exampleclub" }, … }
    // #endregion
    void social;
}

export async function settingThemeUpdateConfig(): Promise<void> {
    // #region setting/theme/update-config
    // two options of the active theme - `font` goes back to the default of the theme, the options not given stay
    const themeConfig = await utility.hook["setting/theme/update-config"]({
        accent: "#0d9488",
        font: null
    });
    // → { headline: "Welcome", accent: "#0d9488", font: "Inter", show_search: true }
    // #endregion
    void themeConfig;
}

export async function settingThemeUpdateConsent(): Promise<void> {
    // #region setting/theme/update-consent
    // the cookie banner of hubsome is always shown, with a link to the privacy policy - only what is given changes,
    // `title` and `description` stay as they are
    const consent = await utility.hook["setting/theme/update-consent"]({
        banner: "on",
        privacy_url: "/privacy"
    });
    // → { banner: "on", title: null, description: null, privacy_url: "/privacy" }
    // #endregion
    void consent;
}

export async function settingThemeUpdateEditor(): Promise<void> {
    // #region setting/theme/update-editor
    // the cards of the editor get the classes `club-…` and may be nested two levels - a new prefix compiles the
    // content of the pages, posts and templates again
    const editor = await utility.hook["setting/theme/update-editor"]({
        class_prefix: "club-",
        max_depth: 2
    });
    // → { class_prefix: "club-", max_depth: 2, default_styles: "theme" }
    // #endregion
    void editor;
}

export async function settingThemeUpdateViewMapping(): Promise<void> {
    // #region setting/theme/update-view-mapping
    // the pages with the tag landing are rendered by the view landing.hbs of the theme - the list replaces every
    // mapping of the type view, so it is the complete list: a view mapping left out is removed. the layouts stay
    const tag = utility.hook["cache/get-resource-by-key"]<Tag>("tag", "slug", "landing");
    const setting = await utility.hook["setting/theme/update-view-mapping"](
        [
            { type: "view", tag_uuid: tag.uuid, view: "landing" }
        ],
        "view"
    );
    // → { mapping: [{ type: "view", tag_uuid: "…", view: "landing" }, { type: "layout", … }] }
    // #endregion
    void setting;
}

// ----------
// themes, backups, import and export, setup
// ----------

export async function themeSetActive(): Promise<void> {
    // #region theme/set-active
    // switches the website to another theme - its config.json and extensions are read, the caches, the template
    // engine and the sessions are built again
    const theme = utility.hook["cache/get-resource-by-key"]<Theme>("theme", "name", "Default theme");
    await utility.hook["theme/set-active"](theme.uuid);
    // → nothing
    // #endregion
}

export async function backupCreate(): Promise<void> {
    // #region backup/create
    // a backup of the whole database before an update, written to content/backup/before-update.json - `file_uuid`
    // is set by the hook
    const backup = await utility.hook["backup/create"]({
        name: "before-update",
        file_uuid: "",
        created_by: utility.session.getIssuer().uuid
    });
    // → { uuid: "0a4c…", name: "before-update", file_uuid: "5d21…", created_at: …, … }
    // #endregion
    void (backup satisfies Backup);
}

export async function backupRestore(): Promise<void> {
    // #region backup/restore
    // restores a backup file over the data there is: what exists is kept, the records of the backup are added
    const file = path.join(utility.core.app.backup.path_absolute, "before-update.json");
    const backupData = JSON.parse(await fs.readFile(file, "utf8")) as BackupDataset;
    await utility.hook["backup/restore"](backupData, {
        behavior: "merge",
        ignore_unknown_fields: false,
        clear_timestamp: false,
        // only for a backup downloaded with its keys
        passphrase: null
    });
    // → nothing - a record that exists already is skipped
    // #endregion
}

export async function backupDelete(): Promise<void> {
    // #region backup/delete
    // the backup and its file
    await utility.hook["backup/delete"](backupUuid);
    // → nothing
    // #endregion
}

export async function exportResourceCreate(): Promise<void> {
    // #region export/resource/create
    // three columns of some articles as an excel file - `id` is the property, `name` the header of the column
    const buffer = await utility.hook["export/resource/create"](
        articleUuidArray,
        "article",
        [
            { id: "reference_number", name: "Number" },
            { id: "name", name: "Name" },
            { id: "price_sales", name: "Price" }
        ],
        { format: "xlsx", text_format: "plain" }
    );
    await fs.writeFile(path.join(utility.core.app.temporary.path_absolute, "article.xlsx"), buffer);
    // → the content of the file
    // #endregion
}

export async function importResourceValidate(): Promise<void> {
    // #region import/resource/validate
    // reads an excel file of articles - every header carries its format, e.g. `name[format:text]` or
    // `description[format:md]`. the rows are kept until import/resource/create imports them
    const buffer = await fs.readFile(path.join(utility.core.app.temporary.path_absolute, "article.xlsx"));
    const result = await utility.hook["import/resource/validate"](buffer, "article");
    // → { uuid: "7c0b…", resource: "article", column: ["reference_number", "name", "price_sales"],
    //     data: [{ reference_number: "A-100", name: "Hoodie", price_sales: 49 }, …] }
    // #endregion
    void result;
}

export async function importResourceCreate(importUuid: string): Promise<void> {
    // #region import/resource/create
    // imports the rows of import/resource/validate: a row with the uuid or the reference number of an article
    // updates it, any other row creates one - a row that fails is skipped
    await utility.hook["import/resource/create"](importUuid, utility.session.getIssuer().uuid);
    // → nothing
    // #endregion
}

export async function setupComplete(): Promise<void> {
    // #region setup/confirm
    // a setup of the theme: the address and the language hubsome filled in were looked at and kept
    await utility.hook["setup/confirm"]("link");
    await utility.hook["setup/confirm"]("language");
    // #endregion

    // #region setup/complete
    // after an installation that set up a user, a default mailbox, the languages and the address by itself -
    // throws with the first step that is missing
    const complete = await utility.hook["setup/complete"]();
    // → true
    // #endregion
    void complete;
}

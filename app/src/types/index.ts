import type {
    HelperOptions as HandlebarsHelperOptions,
    TemplateDelegate
} from "handlebars";

import type { ClientBase, QueryResultRow } from "pg";
import type { CpuInfo } from "os";
import type { Buffer } from "buffer";
import type { Request, Response, Router } from "express";
import type { ParamsDictionary, Query } from "express-serve-static-core";
import type { Stats } from "fs";
import type { IncomingMessage } from "http";
import type { Engine } from "@src/scripts/core/engine/index.js";
import type { CspMode } from "@src/scripts/shared/csp.js";
import type { HookPublic } from "@src/scripts/hook/index.js";
import type { StockChange } from "@src/scripts/hook/article/stock/shared.js";
export type { StockChange };
import { eventValid } from "@src/scripts/helper/on.js";
import { mediaTypeValid } from "@src/scripts/file/media-type.js";

export type ResourceTable =
    | "ai_instance"
    | "api"
    | "article"
    | "backup"
    | "business"
    | "cart"
    | "collection"
    | "component"
    | "cookie"
    | "country"
    | "currency"
    | "event"
    | "extension"
    | "field"
    | "file"
    | "gender"
    | "global"
    | "guest"
    | "invoice"
    | "locale"
    | "mailbox"
    | "member"
    | "membership"
    | "navigation"
    | "order"
    | "page"
    | "payment"
    | "payment_method"
    | "policy"
    | "post"
    | "promotion"
    | "publication"
    | "resource"
    | "revision"
    | "role"
    | "script"
    | "section"
    | "share"
    | "tag"
    | "tax_rate"
    | "template"
    | "theme"
    | "token"
    | "unit"
    | "user"
    | "subscription"
    | "stock_reservation"
    | "subscription_plan"
    | "voucher"
    | "voucher_redemption"
    | "webhook"
    | "webhook_delivery";
/** all resources that have a dedicated database table */
export type CoreResource = ResourceTable | "ai_chat" | "migration" | "schedule_job" | "background_job" | "background_task" | "member_access" | "resource_has_resource" | "setting";
/** all resources present in `/scripts/database` */
export type DatabaseResource = CoreResource | "setup" | "shared";
export type ResourceTemplate =
    | "article"
    | "business"
    | "member"
    | "membership"
    | "page"
    | "post"
    | "shared";
export type ResourceUUID = string;
export type ID = number;
export type Slug = string;
export type UUID = string;
export type ResourceIdentifier = string;
/**
 * a type of media: `avatar`, `cover` and `custom` of an item, `favicon` and `banner` of the website, `thumbnail` of a file
 * of the file browser (made by hubsome) - any other is the code of a field of files
 */
export type MediaType = (typeof mediaTypeValid)[number] | "thumbnail" | (string & {});
export type SessionId = string;
export type ClientUUID = string;
export type Environment = "frontend" | "backend" | "api";
export type BrowserEnvironment = Exclude<Environment, "api">
export type HTTPMethod = "get" | "post" | "put" | "patch" | "delete";
export type ListenerEvent = (typeof eventValid)[number];

/**
 * what an id (the `code` of an item) of a resource may look like - see shared/identifier
 */
export type IdentifierRule = {
    pattern: RegExp;
    max: number;
    /** the text shown when the pattern does not fit - a term of the backend */
    hint: string;
    /**
     * whether no other item of the resource may have the same id - a key names the property the id is unique
     * within (e.g. a field per `resource`), it is checked only if the caller names its value (see `scope`)
     */
    unique: boolean | string;
};

/** what is wrong with an id - see `check` of shared/identifier */
export type IdentifierProblem = {
    /** a term of the backend, `{name}` placeholders filled from `value` - see `format` of shared/identifier */
    message: string;
    value?: Record<string, string | number>;
};

export type IdentifierCheckOptions = {
    /** the item the id is given to, if it exists already - its current id stays valid and it does not take it from itself */
    uuid?: string | null;
    /** ids that are valid anyway, e.g. the current id of the item in a form */
    allow?: string[];
    /** the values of the property an id is unique within (see `IdentifierRule.unique`), e.g. `{ resource: "project" }` of a field */
    scope?: Record<string, unknown>;
    /** whether to look for another item with the id - off for a definition that is initialized again and again */
    unique?: boolean;
};
export type TokenType = "signin" | "signup" | "password_reset" | "preview" | "access" | "webauthn_signin" | "webauthn_registration" | "share" | "generic" | "authorization" | "device_authorization" | "two_factor";

/**
 * the token types stored as their hash - each one is created by a hook of its own, which hands the
 * token out in plain text that one time (`token/access/create`, `token/generic/create`)
 */
export type TokenTypeHashed = "access" | "generic" | "authorization" | "device_authorization" | "two_factor" | "signin" | "signup" | "password_reset";
/**
 * how an app signs in: `authorization_code` through a browser of its own (`/signin/authorize`), `device_code` with a
 * code the member confirms on another device (`/signin/device`)
 */
export type AppClientGrant = "authorization_code" | "device_code";
export type PasskeyDeviceType = "singleDevice" | "multiDevice";
export type ComponentType = "content" | "profile" | "sales";
export type MediaFormatValid = "webp" | "png" | "jpg";

/**
 * Listener for backend events
 */
export type ListenerBackend = (
    target: ListenerTarget[] | null,
    options: Record<string, any> | null,
    utility: Context
) => void;

/**
 * Listener for frontend events - of a theme or of an extension, bound with `{{on}}`. `this` is the css selector of
 * the bound element (`[data-listener-uuid="…"]`, in a `function`, not an arrow function). the return value is ignored, an error is logged by the name of
 * the listener (with `LOG_LEVEL=debug`), and the events of one page do not wait for each other
 */
export type ListenerFrontend = (
    /** the elements `target` of `{{on}}` selects, or the bound element - sent by the browser, so input to check */
    target: ListenerTarget[] | null,
    /** the `option-*` values of `{{on}}`, kept on the server - null without any */
    options: Record<string, any> | null,
    /** the session cache of the visitor, the data of the template context */
    context: SessionCache,
    /** the utility of a listener: the shared one with the session, the client, the values and the extension modules */
    utility: Context
) => void;

/**
 * an error of a listener as it is logged - see `runListener` of `socket/connection`
 */
export interface ListenerErrorLogEntry {
    /** names the side and the listener, e.g. "the frontend listener 'contact/send' failed" */
    message: string;
    /** what the listener threw or rejected with */
    error: unknown;
}

/**
 * writes an error of a listener to the log - `console.error` with `LOG_LEVEL=debug`
 */
export type ListenerErrorLog = (
    message: ListenerErrorLogEntry["message"],
    error: ListenerErrorLogEntry["error"]
) => void;

export type ExtensionImport = {
    /** called like the listeners of the theme - `(target, options, context, utility)` with the utility of a listener */
    listeners?: Record<string, ListenerFrontend>;
    router?: Router;
    init?: (utility: ContextSharedBoot) => void | Promise<void>;
    [x: string]: any;
};

/**
 * sends an email either with a given or the default mailbox
 */
export interface EmailData {
    subject: string;
    html: string;
    text?: string;
    replyTo?: string;
    priority?: "high" | "normal" | "low";
    attachments?: {
        filename: string;
        content: Buffer;
        contentType?: string;
        /** the id an image of the html refers to, as `src="cid:<id>"` */
        cid?: string;
        /** `inline` for a file shown within the mail - `attachment` by default */
        contentDisposition?: "inline" | "attachment";
    }[];
}
export interface RecipientData {
    email: string | string[];
}

export interface ResourceBase<T = void> {
    id: number;
    uuid: ResourceUUID;
    active?: boolean;
    created_by: ResourceUUID;
    created_at: Date;
    updated_by: ResourceUUID | null;
    updated_at: Date | null;
    _resource: ResourceIdentifier;
    field?: Field[] | null;
    field_data?: T | Record<string,any>;
    policy?: Policy[] | null;
}

/**
 * the server-managed bookkeeping fields every `ResourceBase` carries
 * never settable through a client-facing update/insert payload
 */
export type ResourceBookkeepingKey = "id" | "created_by" | "created_at" | "updated_at" | "_resource" | "field" | "field_data" | "policy";

/**
 * the columns every `SharedTemplate` carries, but a write may leave out - the server keeps or defaults them
 * (see `SharedTemplateInsert` / `SharedTemplateUpdate`)
 */
export type ResourceOptionalKey = "published" | "active" | "slug" | "page_uuid" | "sitemap_exclude" | "_resource_alias";

/**
 * `T` without its index signatures. `Omit` on a type that has one - like `SharedTemplate` via `[key: string]: any` -
 * would otherwise drop every named property, since `keyof T` collapses to `string | number`
 */
export type KnownProperties<T> = {
    [P in keyof T as string extends P ? never : number extends P ? never : symbol extends P ? never : P]: T[P]
};

/**
 * `T` minus the server-managed bookkeeping fields, with the columns a write may leave out made optional
 */
export type WritableResource<T extends ResourceBase<any>> =
    Omit<KnownProperties<T>, ResourceBookkeepingKey | ResourceOptionalKey> &
    Partial<Pick<KnownProperties<T>, Extract<keyof KnownProperties<T>, ResourceOptionalKey>>>;

interface ListenerTargetValueFile {
    buffer: ArrayBuffer;
    name: string;
    size: number;
    type: string;
}

export interface ListenerTarget {
    attributes: {
        [x: string]: any;
        class?: string;
        id?: string;
        name?: string;
    };
    tag: string;
    type: string | null;
    value: string | number | boolean | null;
}

export interface ListenerData {
    uuid: UUID;
    target: ListenerTarget[];
    self: UUID;
    trigger: UUID;
}


export interface ListenerClientData {
    uuid: string;
    name: string | null;
    /** the `alias` option of the template, referenced by `for` and `of` of other listeners and used as receive route for transfers */
    alias: string | null;
    event: ListenerEvent;
    target: string | null;
    target_scope: string | null;
    timeout: number | null;
    once: boolean | null;
    interval: number | null;
    for: string | null;
    of: string | null;
    type: string | null;
}

export interface ListenerServerData extends ListenerClientData {
    data: any;
}

export interface ListenerDataset {
    name: string | null;
    event: ListenerEvent;
    data: any | null;
    options: Record<string, any> | null;
}

/**
 * where a helper of hubsome is available (`export const scope` of its file, see scripts/helper/index.ts): `shared` in the
 * views of the backend and in themes, the content of pages and email templates (the frontend engine), `backend` only in
 * the views of the backend
 */
export type HelperScope = "shared" | "backend";

export interface HelperOptions<T extends Record<string, any> = Record<string, any>> extends HandlebarsHelperOptions {
    hash: T;
    fn: TemplateDelegate;
    inverse: TemplateDelegate;
    /**
     * the data of the render: `root` the context of the template (`@root`), besides e.g. `engine` and `theme`. declared
     * here as in handlebars, as a theme compiles against these declarations without the packages of hubsome (see the
     * Dockerfile of a theme) - without, `data` would be missing in its helpers. missing when hubsome calls a helper itself
     */
    data?: any;
}

type ThemeResourceCustomConfig = {
    config?: {
        init?: Record<string, any>;
    };
};

/** a text of an option in the backend - one for every language, or one per language (`{ en: "…", de: "…" }`) */
export type ThemeOptionText = string | Record<string, string>;

interface ThemeOptionBase {
    label: ThemeOptionText;
    description?: ThemeOptionText;
}

interface ThemeOptionTextField extends ThemeOptionBase {
    default?: string;
    placeholder?: string;
    max_length?: number;
}

/** an option of a theme (`setting.custom` of its config.json) - `type` is the field the backend shows for it */
export type ThemeOption =
    | (ThemeOptionTextField & { type: "text" })
    | (ThemeOptionTextField & { type: "textarea" })
    | (ThemeOptionBase & { type: "number"; default?: number; min?: number; max?: number; step?: number })
    | (ThemeOptionBase & { type: "boolean"; default?: boolean })
    /** a hex color with six digits, e.g. `#2563eb` */
    | (ThemeOptionBase & { type: "color"; default?: string })
    | (ThemeOptionBase & { type: "select"; default?: string; options: { value: string; label?: ThemeOptionText }[] });

/** null: a number nobody set and the theme has no default for */
export type ThemeConfigValue = string | number | boolean | null;

/** the values of the options of a theme by their key */
export type ThemeConfigValues = Record<string, ThemeConfigValue>;

/** `theme` of the context of the website: the active theme with the values of its options */
export interface ThemeContext {
    name: string;
    version: string;
    config: ThemeConfigValues;
}

/** an option as the form of the backend shows it, in the language of the backend */
export interface ThemeOptionView {
    key: string;
    type: ThemeOption["type"];
    label: string;
    description: string | null;
    value: ThemeConfigValue;
    options: { value: string; label: string }[] | null;
    placeholder?: string;
    max_length?: number;
    min?: number;
    max?: number;
    step?: number;
}

/** the config.json of a theme - its schema is `themeConfigSchema` (scripts/theme/config-schema.ts) */
export interface ThemeConfig {
    /** the JSON Schema of the file, for the editor: https://hubsome.dev/schema/theme-config.json */
    $schema?: string;
    information: {
        name: string;
        version: string;
        description: string;
        author: string;
        license: string;
    };
    setting?: {
        /** the options a user of the backend changes - a template reads them as `theme.config.<key>` */
        custom?: Record<string, ThemeOption>;
        client?: {
            root_query_selector?: string;
        };
        /** the files of `assets/` */
        asset?: {
            /** minifies the stylesheets and scripts while `MINIFY` is on - off unless set */
            minify?: boolean;
            /** files that are never minified, relative to `assets/` - `*` within a directory, `**` across them */
            exclude?: string[];
        };
        guest?: ThemeResourceCustomConfig;
        member?: ThemeResourceCustomConfig;
        /** the cards of the editor */
        editor?: {
            /**
             * false: the theme styles the cards itself - the basic styles of hubsome are not delivered, unless the
             * settings of the editor say so (`SettingThemeEditor.default_styles`). delivered by default
             */
            default_styles?: boolean;
            /** ready-made groups of cards the editor offers, see `EditorPatternDefinition` */
            pattern?: EditorPatternDefinition[];
        };
        /** the cookie banner hubsome generates, see `SettingThemeConsent` */
        consent?: {
            /**
             * true: hubsome generates the cookie banner, unless the settings of the theme in the backend say
             * otherwise (`SettingThemeConsent.banner`). off by default - a theme brings its own
             */
            banner?: boolean;
            /** false: the theme styles the banner itself - the basic styles of hubsome are left out. delivered by default */
            default_styles?: boolean;
            /** where the banner is shown: `bottom` (the default) as a bar at the bottom, `center` as a dialog in the middle */
            position?: ConsentBannerPosition;
        };
        /** the ai of the backend */
        ai?: {
            /** put in front of every call, e.g. the tone of the brand - the prompt of an ai instance follows it */
            system_prompt?: string;
        };
        /**
         * true: the anonymous heartbeat of the instance names this theme with its version - for a published theme.
         * off by default: the name of a theme of one's own could name its owner. see scripts/core/telemetry.ts
         */
        telemetry?: boolean;
    };
}

/**
 * the ai of the backend
 */
export interface AiConfig {
    /** the assistant (`scripts/ai/assistant.ts`) */
    assistant: {
        /** the calls of tools one instruction may lead to - then the assistant has to answer */
        tool_call_limit: number;
        /** the writing calls of one plan - a plan with more is refused, so that nothing changes many items by mistake */
        plan_limit: number;
        /** the result of a tool handed to the model is cut to this many characters */
        result_length: number;
        /** the conversations the history shows at most */
        history_limit: number;
    };
}

export interface APIConfig {
    rate_limit: {
        default_window: number;
        default_requests_per_window: number;
        /** per member token - an app syncs in bursts, and each token counts on its own */
        member_requests_per_window: number;
    };
}

export interface AppConfig {
    port: {
        http: number;
        https: number;
    };
    url: string;
    name: string;
    /** the iana time zone dates are shown in when the browser did not report one (`APP_TIMEZONE`) */
    timezone: string;
    /** the largest body a request may send, as body-parser reads it (`APP_BODY_LIMIT`, e.g. "10mb") */
    body_limit: string;
    /** the largest body of the signin, signup, password reset and passkey routes */
    body_limit_signin: string;
    /** whether other instances run on the same database (`APP_CLUSTER`) - they tell each other about changes */
    cluster: boolean;
    /** a change of a file of the theme shows in the open pages at once (`APP_HOT_RELOAD`), for the development of a theme */
    hot_reload: boolean;
    /** how many versions of an item (a page, a post, …) are kept (`REVISION_LIMIT`) - 0 keeps none */
    revision_limit: number;
    /** the largest message of a websocket, in bytes */
    socket_payload_limit: number;
    /**
     * whom the instance believes the address of a request from `X-Forwarded-For` (`APP_TRUST_PROXY`), as express takes
     * it: the number of proxies in front of it, true for every one, false for none, or addresses ("loopback", …)
     */
    trust_proxy: boolean | number | string;
    version: string;
    root: string;
    log_level: "quiet" | "debug";
    asset: {
        path: string;
        path_absolute: string;
        directory: string;
        /** seconds a versioned asset is cached by the browser (`ASSET_CACHE`) - 0 turns the versions off */
        cache: number;
    };
    runtime: {
        path: string;
        path_absolute: string;
        directory: string;
        alias: string;
    };
    view: {
        path: string | null;
        path_absolute: string;
        directory: string;
    };
    file: {
        path: string;
        path_absolute: string;
        directory: string;
    };
    media: {
        path: string;
        path_absolute: string;
        directory: string;
    };
    theme: {
        path: string;
        path_absolute: string;
        directory: string;
        /** the theme a new instance runs its setup with (`APP_THEME`) */
        initial: string | null;
    };
    backup: {
        path: string;
        path_absolute: string;
        directory: string;
        /** how long a storage may not answer before the backup counts as failed, in ms */
        storage_timeout: number;
        /** what of the answer of a storage is kept, in bytes */
        storage_body_limit: number;
    };
    debug: {
        path: string;
        path_absolute: string;
        directory: string;
    };
    certificate: {
        path: string;
        path_absolute: string;
        directory: string;
    };
    temporary: {
        path: string;
        path_absolute: string;
        directory: string;
    };
    /** the keyring directory */
    secret: {
        path: string;
        path_absolute: string;
        directory: string;
    };
}

/** the keys of the environment */
export interface SecretConfig {
    /** `APP_SECRET`: the active key, never written to disk */
    active: string | null;
    /** `APP_SECRET_PREVIOUS`: former values of `APP_SECRET`, to read what they encrypted */
    previous: string[];
}

export interface DatabaseFormat {
    character_set: string;
    collation: string;
}

export interface DatabaseConfig {
    connection: {
        host: string;
        port: number;
        name: string;
        user: string;
        password: string;
        /**
         * the connection to postgres encrypted (`DATABASE_SSL`): false for none, `rejectUnauthorized: false` encrypted
         * without checking the certificate (`require`), `true` with checking it (`verify`)
         */
        ssl: false | { rejectUnauthorized: boolean };
        /** how many connections the app keeps to postgres at most (`DATABASE_POOL_SIZE`) */
        pool_size: number;
    };
    format: DatabaseFormat;
    event: {
        /** how many days an event is kept (`EVENT_RETENTION_DAYS`, default 30) - 0 keeps every one */
        retention_days: number;
    };
    /** how many seconds the start waits for the database server (`DATABASE_WAIT_TIMEOUT`, default 60) */
    wait_timeout: number;
}

export interface FileConfig {
    media: {
        convert: MediaFormatValid[];
        /** an image the tools of an ai set (`scripts/file/item-image.ts`) */
        import: {
            /** the largest image that is taken, in bytes */
            size_limit: number;
            /** how long the download of an image may take, in ms - its redirects included */
            download_timeout_ms: number;
            /** the redirects a download follows at most */
            redirect_limit: number;
        };
    };
}

export interface PerformanceConfig {
    minify: boolean;
    /** 
     * how long the rebuild of the sessions works in one go, in ms; 
     * the requests waiting are answered in between
     */
    session_rebuild_slice_ms: number;
}

/**
 * how the background jobs are run
 */
export interface BackgroundJobConfig {
    /**
     * how long an instance holds a background job without prolonging it - several times the heartbeat, so a failed
     * query is no loss
     */
    lease_seconds: number;
    /** how often the lease is prolonged, and a cancel on another instance is noticed at the latest */
    heartbeat_ms: number;
    /**
     * how often it is looked for background jobs - one started here begins at once, this is for those left behind by
     * another instance
     */
    poll_ms: number;
    /** the sessions are rebuilt and the caches brought up to date once for the tasks of this time */
    batch_ms: number;
    /** an ai that is busy or not there is asked again */
    ai_retry: {
        delay_ms: number;
        /** the background job pauses once it was in vain so many times, by the reason of the error */
        attempts: Record<string, number>;
    };
}

export interface MemberConfig {
    /** the export of the data of a member (`member/export`), through the api and the website together */
    export: {
        attempt_limit: {
            /** how many exports a member may start in the window */
            count: number;
            window_ms: number;
        };
    };
}

/**
 * the search of the website (listener `search`)
 */
export interface SearchConfig {
    /** the longest query that is searched, in characters - a longer one is cut */
    query_max: number;
    /** how many results are shown when the listener has no `option-limit` */
    result_limit: number;
    /** how long the excerpt of a result is, in characters */
    excerpt_length: number;
}

/**
 * the times and limits of the signin of browsers, apps and devices. times in
 * milliseconds unless the name says otherwise
 */
export interface TokenConfig {
    /** the length of a token created by `token/create` (a preview, a share) */
    length: number;
}

export interface SigninConfig {
    /** the signin of an app through a browser of its own (`/signin/authorize`, PKCE) */
    app: {
        /** how long a started app signin waits for the member to sign in */
        pending_ms: number;
        /** how long the code handed to the app is valid */
        code_ms: number;
    };
    /** the signin of a device without a browser, e.g. a TV (`/signin/device`, like RFC 8628) */
    device: {
        /** how long a device waits for the member to confirm its code (`expires_in`) */
        expires_ms: number;
        /** how often a device may ask whether it was confirmed, in seconds (`interval`) */
        interval_seconds: number;
        /** what asking sooner adds to the interval of that device, in seconds (`slow_down`) */
        slow_down_seconds: number;
        /**
         * the code the member types in. the apps check a code as well before they send it - the iOS app with the
         * same alphabet and length (`DeviceConfirm.normalize` of the app)
         */
        user_code: {
            /** consonants only by default - no words to read into it, nothing to mix up (RFC 8628 6.1) */
            alphabet: string;
            length: number;
        };
        /** how many codes one member may look up or confirm within the window - a code is a guess away otherwise */
        confirm_limit: {
            attempts: number;
            window_ms: number;
        };
    };
    /** how long a restricted page waits for the signin it sent the visitor to */
    return_ms: number;
    /** the second factor of a signin with a password (TOTP), see hook/two-factor and hook/session/signin/two-factor */
    two_factor: {
        /** how many steps of 30 seconds a code may be off - the clock of a phone is not exact */
        window: number;
        /** how long the code may be entered once the password fit */
        challenge_ms: number;
        /** how many codes may be tried for one password that fit - then the password is asked for again */
        challenge_attempts: number;
        /** how many codes may be tried for one account within the window, across signins */
        attempt_limit: {
            account: number;
            window_ms: number;
        };
        /** how many recovery codes a setup hands out */
        recovery_count: number;
    };
    /** the mails with a link or a code - signin, signup and password reset, see hook/session/signin/request */
    email: {
        /**
         * how many mails may be asked for within the window - for one address, whoever asks, and from one session,
         * whichever address. a mail can be asked for anybody's address, so this keeps a mailbox from being flooded
         */
        attempt_limit: {
            address: number;
            session: number;
            window_ms: number;
        };
        /** the code of a signin mail, see hook/session/signin/code */
        code: {
            /** how many codes may be tried for one address within the window - on top of the tries per code */
            attempt_limit: {
                address: number;
                window_ms: number;
            };
        };
    };
    /** the signin with email and password, see hook/session/signin/validate and hook/shared/update-password */
    password: {
        /** the shortest password that may be set - a reset, the profile, the backend */
        length_min: number;
        /**
         * how many passwords may be tried within the window - for one address, whoever tries, and from one session,
         * whichever address. a wrong guess costs a scrypt hash, so this guards the server as well
         */
        attempt_limit: {
            address: number;
            session: number;
            window_ms: number;
        };
    };
    /** the limits per address of the functional routes of the signin and the signup */
    rate_limit: {
        window_ms: number;
        /** asking for a mail - a signin link, a signup link */
        request: number;
        /** proving who one is - a code, a token exchange, a passkey */
        verify: number;
        /** a device asking whether its signin was confirmed */
        poll: number;
    };
}

/** the configuration a template is rendered with - without the database and the keys */
export interface CoreConfig {
    api: APIConfig;
    app: AppConfig;
    file: FileConfig;
    performance: PerformanceConfig;
    signin: SigninConfig;
}

/**
 * a request handed to a route an extension registered with `http.register` - unlike an api endpoint
 * it is passed on as it arrived: any method, the headers and the raw body
 */
export interface HttpRouteRequest {
    /** the http method in upper case, e.g. "PROPFIND" */
    method: string;
    /** the path below the prefix the route was registered with - always starting with "/" */
    path: string;
    /** the whole path of the request, prefix included */
    path_full: string;
    query: Record<string, string>;
    /** the headers with lower case names, repeated ones joined by ", " */
    headers: Record<string, string>;
    /** the body as text, an empty string for a request without one */
    body: string;
    /** where the request was sent to, e.g. "https://example.com" - to build absolute links */
    origin: string;
}

export interface HttpRouteResponse {
    status: number;
    headers?: Record<string, string>;
    body?: string | Buffer | null;
}

/** what an extension subscribes to the events of hubsome with, see `utility.event.on` */
export type EventHandler = (event: EventRaw) => void | Promise<void>;

export type HttpRouteCallback = (
    request: HttpRouteRequest
) => HttpRouteResponse | Promise<HttpRouteResponse>;

export interface ContextShared {
    api: {
        /** executes a previously registered api endpoint */
        execute: (
            route: string,
            query?: Record<string, any> | null,
            method?: HTTPMethod
        ) => any;
        /** registers a custom api endpoint */
        register: (
            endpoint: string,
            action: HTTPMethod,
            callback: Function,
            options: {
                restricted: boolean;
                internal: boolean;
                /**
                 * false answers the endpoint without a session: no session is created or read for its requests and
                 * no session cookie is set - e.g. for an endpoint other servers call regularly, where every call
                 * would otherwise leave a session behind. only for public endpoints (neither restricted nor
                 * internal), and a member token is not taken there. true unless set
                 */
                session?: boolean;
            }
        ) => void;
        /**
         * adds the part of the extension to the public `GET /api/status/instance`, under its code - e.g. its version
         * and which of its features are switched on. public: nothing secret belongs in it
         */
        info: (callback: () => Record<string, unknown> | Promise<Record<string, unknown>>) => void;
        /**
         * registers an app members may sign in to: through `/signin/authorize`, with the exact addresses the
         * instance may send the code back to, and/or through `/signin/device` with a code shown on a screen without a
         * browser (`grant`, by default only `authorization_code`)
         */
        client: (client: { id: string; name: string; redirect_uri: string[]; grant?: AppClientGrant[] }) => void;
    };
    /**
     * an error to throw that the api answers with its status code - `reason` is the stable `code` a client reacts to
     * (e.g. `project_locked`), `message` is for people and translated by the extension. e.g. in an endpoint of
     * `api.register` or a validator of `memberAccess.validator`: `throw utility.status(422, "sub_project_cycle", "…")`
     */
    status: (code: number, reason: string, message: string, data?: unknown) => import("@src/scripts/shared/status.js").StatusError;
    /** the checks hubsome validates its own input with - an extension checks its input the same way */
    validate: {
        /** whether a value is a uuid - a type guard, so a value of a request (`unknown`) is a string afterwards */
        uuid: (value: unknown) => value is string;
        /** whether a value has the shape of an email address - whether the address exists is not checked */
        email: (value: unknown) => boolean;
        /**
         * whether a value is a slug a page or a post may take: no invalid character, not too long, not reserved and
         * not taken by another item - the slugs of `whitelist` count as free (e.g. the current one of the item)
         */
        slug: (value: unknown, whitelist?: string[]) => boolean;
    };
    /**
     * a text as a slug, e.g. for the address of an item, an id or a filter: lower case letters, digits and single hyphens
     * ("Prüfung B1" becomes "pruefung-b1") - empty when nothing of the text is left. `length_max` shortens it, a slug of
     * an item has at most 50 characters. whether it is free tells `validate.slug`
     */
    slugify: (value: string, options?: { length_max?: number }) => string;
    /** what members may do with the items of resources */
    memberAccess: {
        /** builds the conditions of the rules - its result is data, not code that runs */
        builder: import("@src/scripts/member-access/builder.js").MemberAccessBuilder;
        /** declares the rules of a resource of hubsome itself (e.g. `member`), which has no `resource/initialize` */
        native: (resource: string, rule: MemberAccess | false) => void;
        /** adds code that may turn a write of members down or complete it - never open anything */
        validator: (resource: string, validator: import("@src/scripts/member-access/validator.js").MemberAccessValidator) => void;
        /**
         * runs a callback as the system - reads and writes without the rules, in a listener of an extension with
         * `member_access.enforce`; its events say so (`data.as`). outside of such a listener it just runs the callback
         */
        asSystem: <T>(callback: () => T | Promise<T>) => Promise<T>;
    };
    member: {
        /**
         * adds what the extension does when a member account is deleted (hook `member/delete`, from the backend, the
         * theme or `DELETE /api/member/<uuid>` of the member themselves): `check` may refuse it before anything is
         * changed, `delete` removes what the extension keeps of the member - things hubsome can not know about, such as
         * items shared with others. subscriptions, relations with `on_delete`, member tokens and sessions are hubsome's.
         * registered in `init`, cleared on every boot
         */
        onDelete: (handler: MemberDeleteHandler) => void;
        /**
         * adds what the extension keeps of a member to the export of their data (hook `member/export`, from the backend,
         * `@hubsome/member/export` or `GET /api/member/<uuid>/export`) - plain data that can be written as json, under
         * the code of the extension. registered in `init`, cleared on every boot
         */
        onExport: (handler: MemberExportHandler) => void;
    };
    http: {
        /**
         * answers every request below a path prefix (e.g. "/caldav") with a callback of the extension,
         * whatever its method. it runs ahead of the session and of every other route, so the request
         * neither gets a session nor a cookie - the callback authenticates on its own, if at all
         */
        register: (
            prefix: string,
            callback: HttpRouteCallback
        ) => void;
    };
    event: {
        /**
         * calls `handler` after hubsome recorded an event that matches `pattern` - the key of an event
         * (e.g. "subscription.update"), a prefix with a wildcard ("order.*") or "*", the same as for the
         * outgoing webhooks. runs in the background and is not retried; registered in `init`, cleared on
         * every boot
         */
        on: (pattern: string, handler: EventHandler) => void;
    };
    scheduleJob: {
        /**
         * declares a schedule job, which runs at set times - registered in `init`, cleared on every boot. on one instance
         * at a time, and never next to itself. what it writes is recorded with the code of the extension
         */
        register: (definition: ExtensionScheduleJob) => void;
    };
    backgroundJob: {
        /**
         * declares a background job - registered in `init`, cleared on every boot, started with the
         * hook `background_job/start`. hubsome queues it, runs one task after the other, shows how far it is
         * in the backend and goes on with it after a restart
         */
        register: <Input = any, Task = any>(definition: ExtensionBackgroundJob<Input, Task>) => void;
    };
    editor: {
        /**
         * adds a card to the editor of the backend - its type is prefixed with the code of the extension
         * (`<code>/<name>`). a card with fields is edited as a form, its data stored as json. registered in `init`,
         * cleared on every boot - content of a card that is no longer registered is left out when rendered
         */
        card: (definition: Omit<EditorCardDefinition, "extension">) => void;
        /**
         * adds a pattern to the editor of the backend - a ready-made group of cards an author puts in as a copy. its
         * content stays when the extension is gone, as long as its cards exist. registered in `init`, cleared on every boot
         */
        pattern: (definition: EditorPatternDefinition) => void;
        /**
         * a copy of an item (or a list of them) for an application that shows its content itself: its html without the
         * marks hubsome finds the cards by. what the html needs is beside it (`css` and `js`, `<x>_css` and `<x>_js` of a
         * description). the api does this for every answer, also of the endpoints of an extension - for what leaves in
         * another way, e.g. a http route
         */
        standalone: <T>(data: T) => T;
    };
    /** allows listening for internal cache events */
    cache: {
        session: EventEmitter
    };
    /** the settings of the app: its address, name, ports, paths and version */
    core: {
        app: AppConfig;
    };
    email: {
        send: (
            emailData: EmailData,
            recipientData: RecipientData,
            mailboxData?: Mailbox
        ) => Promise<void>;
        /** renders the email template (kind `email`, type `view`) with this code - the html to send with `send` */
        render: (
            code: Template["code"],
            context: Record<string, any>
        ) => Promise<string>;
        verify: (
            mailboxData: MailboxConnectionInformation
        ) => Promise<void>;
    };
    engine: Engine;
    locale: {
        localize: Function;
        isSupported: Function;
        /**
         * the language of the session in its target - in the backend the one of its interface, in the
         * frontend the one of the website the visitor reads. without a session the default one
         */
        getCurrent: () => string;
        /**
         * a term in the language of the session, with its `{name}` placeholders filled in - like the
         * `localize` helper renders it. in the backend by the dictionary files of the backend (the term
         * is english), in the frontend by the dictionary of the website
         *
         * @example translate("Page {name} deleted successfully.", { name })
         * @example translate("Ressource gespeichert", null, { en: "Resource saved" })
         */
        translate: (
            term: string,
            value?: Record<string, unknown> | null,
            /** translations by locale, preferred over the dictionary */
            translation?: Record<string, string> | null
        ) => string;
    };
    hook: HookPublic;
    session: {
        id: SessionId;
        /** get the resource and resource uuid of the session issuer of the target defined when constructing the context */
        getIssuer: () => {
            resource: ResourceIdentifier,
            uuid: ResourceUUID
        };
        /** gets the config object of the session issuer of the target defined when constructing the context */
        getIssuerConfig: () => Promise<Record<string, any> | null>;
        /** sets the config object of the session issuer of the target defined when constructing the context */
        setIssuerConfig: (
            config: Record<string, any>
        ) => Promise<void>;
        /** resets the config object of the session issuer of the target defined when constructing the context */
        resetIssuerConfig: () => Promise<void>;
        /** sets the locale of the session - throws for a locale that is not enabled */
        setLocale: (
            locale: string
        ) => Promise<void>;
        /** stores a value in the data of the session and builds its cache again */
        setValue: (
            key: keyof SessionDataRaw,
            value: any | null
        ) => Promise<void>;
    };
}

export type ContextSharedBoot = Omit<ContextShared, "session">;

export interface ContextListener {
    client: {
        /** updates a html segment either by query selector or the root element defined in the theme config.json */
        refresh: (
            querySelector?: string | null,
            options?: {
                /** wraps this refresh in a view transition, so the theme can animate the layout shift it causes via ::view-transition-* rules */
                view_transition?: boolean;
            }
        ) => Promise<void>;
        /** triggers a page reload on the client side */
        reload: () => void;
        /** redirects the client to another site inside the app */
        redirect: (
            slug: Slug,
            param?: string[] | null,
            query?: Record<string,string>
        ) => void;
        /** triggers a file download for the client */
        download: (
            buffer: Buffer,
            fileName: string
        ) => void;
        /**
         * executes any function on the client side - `method` is its path in the window object, nested
         * ones separated by dots: `execute("my.nested.method", 1)` calls `window.my.nested.method(1)`
         */
        execute: (
            method: string,
            ...parameters: any[]
        ) => void;
        /** focuses an element on the client side - or blurs it with `focusState` false */
        setFocus: (
            querySelector: string,
            focusState: boolean
        ) => void;
        /** sets the value of an input element on the client side */
        setValue: (
            querySelector: string,
            value: string | number | boolean | null
        ) => void;
        /** set a url query parameter */
        setParam: (
            key: string,
            value: string | number | boolean | null
        ) => void;
        /** clears all paramters set on the client side */
        clearParams: () => void;

        /** deletes one parameter on the client side */
        deleteParam: (
            key: string
        ) => void;
        /** adds a css class to an html element */
        addClass: (
            querySelector: string,
            className: string
        ) => void;
        /** removes a css class from an html element */
        removeClass: (
            querySelector: string,
            className: string
        ) => void;
        /** adds a data attribute to an html element */
        addDataAttribute: (
            querySelector: string,
            attributeName: string,
            attributeValue: string | number | boolean | null
        ) => void;
        session_id: SessionId;
        socket: SocketClient | null;
    };
    extension: Record<string, any>;
    /** gets a permanently set session value */
    getValue: (
        namespace: string
    ) => any;
    /** permanently sets a session value */
    setValue: (
        namespace: string,
        value: any
    ) => void;
    /** gets a session value that lasts until the next session refresh, e.g. following a page reload */
    getTempValue: (
        namespace: string
    ) => any;
    /** sets a session value that lasts until the next session refresh, e.g. following a page reload */
    setTempValue: (
        namespace: string,
        value: any | null
    ) => void;
    /** clears a temporarily set session value */
    clearTempValue: (
        namespace: string
    ) => void;
    /** extracts the value of a list of listeners targets  
     * only works for inputs that have a set `name` attribute
     */
    getValueFromTarget<T extends ListenerTarget["value"]>(
        name: string,
        target: ListenerTarget | ListenerTarget[],
        type?: "string" | "number" | "boolean"
    ): T;
    getValueFromTarget<T extends string>(
        name: string,
        target: ListenerTarget | ListenerTarget[],
        type?: "string"
    ): T;
    getValueFromTarget<T extends number>(
        name: string,
        target: ListenerTarget | ListenerTarget[],
        type?: "number"
    ): T | number;
    getValueFromTarget<T extends boolean>(
        name: string,
        target: ListenerTarget | ListenerTarget[],
        type?: "boolean"
    ): T | boolean;
}

export interface WebSocketExtended extends WebSocket {
    namespace: string | null;
    handshake: {
        client_uuid: ClientUUID;
        headers: IncomingMessage["headers"];
    };
}

export interface SocketClientRegistryDataset {
    webSocket: SocketClient;
    namespace: string | null;
    handshake_complete: boolean;
    issued_at: Date;
}

export interface SocketClient {
    session: {
        session_id: SessionId;
        data?: SessionDataRaw | undefined;
    };
    handshake: {
        headers: IncomingMessage["headers"];
        client_uuid: ClientUUID;
    };
    namespace: string | null;
    /** issue a file transfer */
    send: (
        data: any
    ) => void;
    /** register a listener to a socket event */
    on: (
        route: string,
        callback: SocketOnCallback
    ) => void;
    /** send a message on a particular route */
    emit: (
        route: string,
        data: any,
        callback?: (...data: any) => void
    ) => void;
    /** join a room */
    join: (
        session_id: SessionId
    ) => void;
    /** listen to a file transfer */
    receive: (
        route: string,
        callback: (
            meta: {
                progress: number,
                status: "done" | "in_progress"
            },
            buffer: Buffer,
            /** optional data that can be passed from the frontend */
            data: any
        ) => void,
        options?: SocketClientReceiveOptions
    ) => void;
    /** stop listening to a route */
    off: (
        route: string
    ) => void;
}

export type SocketClientReceiveOptions = {
    output: "stream" | "buffer"
}

export interface SocketServer {
    /** listen for server events */
    on: (
        route: "connection" | "disconnection",
        callback: (
            socket: SocketClient
        ) => void | Promise<void>
    ) => void;
    /** only listen to messages in a particular namespace */
    of: (
        namespace: string
    ) => NamespacedSocketServer;
    /** register a middleware that runs on every request */
    use: (
        callback: (
            socket: SocketClient,
            /** proceed with the next middleware */
            next: (error?: Error) => void
        ) => void
    ) => void;
}

export interface NamespacedSocketServer extends Omit<SocketServer, "of"> {
    /** stops the server from listening to a particular namespace */
    off: (
        route: string
    ) => void;
}

export type SocketOnCallback = (
    data: any,
    callback: (
        ...args: any
    ) => void | Promise<void>
) => void;

export interface ContextExtension {
    extension: Extension;
    socket: {
        emit: SocketClient["emit"];
    } | null;
    store: {
        /** the data stored with `update` - null while nothing was stored */
        get: () => Promise<Record<string, any> | null>;
        /** stores data of the extension in its record, replacing what was there */
        update: (
            data: any
        ) => Promise<void>;
    };
}

/**
 * useful utility functions and static properties
 */
export type Context = ContextShared & ContextListener;

export interface ContextSession {
    session: SessionData;
}

export interface ArticleRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    reference_number: string | null;
    name: string;
    slug: Slug | null;
    page_uuid: ResourceUUID | null;
    sitemap_exclude: boolean;
    version: boolean;
    /** delivered outside the backend (theme context, member api, api keys, mcp) */
    published: boolean;
    /** the blocks of the editor */
    description: EditorContent[] | null;
    /** the html of the blocks, made when read */
    description_html?: string | null;
    /** the css and js its html needs - within a page of hubsome they come on their own */
    description_css?: string | null;
    description_js?: string | null;
    price_cost: number;
    price_sales: number;
    stock: number;
    /** the stock is kept: a sale reduces it, without stock the article can not be bought - see shared/stock.ts */
    stock_managed: boolean;
    /** sold out by hand, whatever the stock */
    sold_out_manual: boolean;
    currency_uuid: ResourceUUID;
    unit_uuid: ResourceUUID | null;
    tax_rate_uuid: ResourceUUID;
    vendor_uuid: ResourceUUID | null;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Article extends ArticleRaw {
    parent: Record<string, any>;
    vendor: Record<string, any>;
    currency: Record<string, any>;
    unit: Record<string, any>;
    tax_rate: Record<string, any>;
    field?: Field[] | null;
    tag?: Tag[] | null;
    child?: Article[] | null;
    /** made when read: sold out by hand, or the stock is kept and less than one is left */
    sold_out: boolean;
    /** made when read: published and not sold out - whether it can be bought right now */
    purchasable: boolean;
    /** made when read: how many can be bought, null without a limit (the stock is not kept) */
    stock_available: number | null;
    _resource: "article";
}

export interface ArticleInsert {
    uuid?: Article["uuid"];
    reference_number?: Article["reference_number"];
    name: Article["name"];
    slug?: Article["slug"];
    page_uuid?: Article["page_uuid"];
    sitemap_exclude?: Article["sitemap_exclude"];
    version?: Article["version"];
    published?: Article["published"];
    description?: Article["description"] | EditorContentWritten;
    price_sales?: Article["price_sales"];
    price_cost?: Article["price_cost"];
    stock?: Article["stock"];
    stock_managed?: Article["stock_managed"];
    sold_out_manual?: Article["sold_out_manual"];
    vendor_uuid?: Article["vendor_uuid"];
    currency_uuid?: Article["currency_uuid"];
    unit_uuid?: Article["unit_uuid"];
    tax_rate_uuid?: Article["tax_rate_uuid"];
    created_by?: Article["created_by"] | null | undefined;
}

export interface ArticleUpdate {
    uuid: Article["uuid"];
    reference_number?: Article["reference_number"];
    name: Article["name"];
    slug?: Article["slug"];
    page_uuid?: Article["page_uuid"];
    sitemap_exclude?: Article["sitemap_exclude"];
    version?: Article["version"];
    published?: Article["published"];
    description?: Article["description"] | EditorContentWritten;
    price_sales?: Article["price_sales"];
    price_cost?: Article["price_cost"];
    stock?: Article["stock"];
    stock_managed?: Article["stock_managed"];
    sold_out_manual?: Article["sold_out_manual"];
    vendor_uuid?: Article["vendor_uuid"];
    currency_uuid?: Article["currency_uuid"];
    unit_uuid?: Article["unit_uuid"];
    tax_rate_uuid?: Article["tax_rate_uuid"];
    tag?: ResourceUUID[] | null;
    child?: ResourceUUID[] | null;
    updated_by?: Article["created_by"] | null | undefined;
}

export interface BusinessRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    reference_number: string | number;
    name: string;
    alias: string;
    slug: Slug;
    page_uuid: ResourceUUID;
    sitemap_exclude: boolean;
    street: string;
    street_number: string;
    postal_code: string;
    city: string;
    country_uuid: ResourceUUID;
    website: string;
    /** the tax number (Steuernummer) - this or `vat_id` is needed for the business to write invoices */
    tax_number: string | null;
    /** the vat identification number (USt-IdNr.) */
    vat_id: string | null;
    email: string | null;
    phone: string | null;
    /** the bank account, printed on the invoices the business writes */
    bank_holder: string | null;
    bank_iban: string | null;
    bank_bic: string | null;
    active: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Business extends BusinessRaw {
    country?: Country;
    order?: Order[] | null;
    api?: API[] | null;
    field?: Field[] | null;
    tag?: Tag[] | null;
    _resource: "business";
}

export interface BusinessInsert {
    uuid?: Business["uuid"];
    name: Business["name"];
    alias?: Business["alias"];
    slug?: Business["slug"];
    page_uuid?: Business["page_uuid"];
    sitemap_exclude?: Business["sitemap_exclude"];
    street?: Business["street"];
    street_number?: Business["street_number"];
    postal_code?: Business["postal_code"];
    city?: Business["city"];
    country_uuid?: Business["country_uuid"];
    website?: Business["website"];
    tax_number?: Business["tax_number"];
    vat_id?: Business["vat_id"];
    email?: Business["email"];
    phone?: Business["phone"];
    bank_holder?: Business["bank_holder"];
    bank_iban?: Business["bank_iban"];
    bank_bic?: Business["bank_bic"];
    reference_number?: Business["reference_number"];
    active?: Business["active"];
    created_by?: Business["created_by"] | null | undefined;
}

export interface BusinessUpdate {
    uuid: Business["uuid"];
    name: Business["name"];
    alias?: Business["alias"];
    slug?: Business["slug"];
    page_uuid?: Business["page_uuid"];
    sitemap_exclude?: Business["sitemap_exclude"];
    street?: Business["street"];
    street_number?: Business["street_number"];
    postal_code?: Business["postal_code"];
    city?: Business["city"];
    country_uuid?: Business["country_uuid"];
    website?: Business["website"];
    tax_number?: Business["tax_number"];
    vat_id?: Business["vat_id"];
    email?: Business["email"];
    phone?: Business["phone"];
    bank_holder?: Business["bank_holder"];
    bank_iban?: Business["bank_iban"];
    bank_bic?: Business["bank_bic"];
    reference_number?: Business["reference_number"];
    active?: Business["active"];
    updated_by?: Business["created_by"] | null | undefined;
    tag?: ResourceUUID[] | null;
    field?: ResourceFieldUpdate[] | null;
}

export interface FileRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    name: string;
    display_name?: string;
    description?: string;
    kind: "file" | "media" | "theme" | "backup";
    type: "file" | "directory";
    path: string;
    extension?: string;
    size?: number;
    config?: {
        hidden?: boolean;
        resize?: boolean;
        width?: number;
        height?: number;
        original?: boolean;
    };
    /** delivered outside the backend (theme context, member api, api keys, mcp) */
    published: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface File extends FileRaw {
    field: Field[] | null;
    _resource: "file";
    content: File[] | null;
    version: File[] | null;
}

export interface FileRecurred extends FileRaw {
    content?: File["content"];
}

export interface FileInsert {
    uuid?: FileRaw["uuid"];
    name: FileRaw["name"];
    display_name?: FileRaw["display_name"];
    description?: FileRaw["description"];
    kind: FileRaw["kind"];
    type: FileRaw["type"];
    path: FileRaw["path"];
    extension?: FileRaw["extension"];
    size?: FileRaw["size"];
    config?: File["config"];
    published?: FileRaw["published"];
    created_at?: FileRaw["created_at"];
    created_by?: FileRaw["created_by"] | null | undefined;
}

export interface FileUpdate {
    uuid: File["uuid"];
    name: File["name"];
    display_name?: File["display_name"];
    description?: File["description"];
    size?: File["size"];
    config?: File["config"];
    published?: File["published"];
    updated_by?: File["updated_by"] | null | undefined;
    tag?: ResourceUUID[] | null;
    policy?: ResourceUUID[] | null;
}

export interface FileReplace {
    uuid: File["uuid"];
    path: File["path"];
    name: File["name"];
    extension: File["extension"];
    kind: File["kind"];
    config?: File["config"];
    updated_by: ResourceUUID;
}

export interface FileMedia {
    uuid?: UUID;
    type: MediaType;
    name?: string;
    path?: string;
    extension: string;
    stat?: Stats;
    resize?: boolean | "original" | "version";
    resource?: ResourceIdentifier;
    resource_uuid?: ResourceUUID;
    created_at?: Date;
    created_by: ResourceUUID;
    updated_at?: Date | null;
    updated_by?: string | null;
}

/**
 * one image of a `multi_media` field - the image is stored as `<name>.<format>` plus the resized
 * versions `<name>_<size>.<format>` under `/media/<resource>/<uuid>/<field code>/`
 */
export interface MultiMediaItem {
    /** the uuid of the original file - deleting it takes its versions along */
    uuid: ResourceUUID;
    /** what tells the images of a field apart - ordered by it, as it starts with the time of the upload */
    name: string;
    /** the full size image */
    url: string;
    /** the resized versions by the name of their size (see the `core.image` setting), e.g. `s`, `m`, `l` */
    size: Record<string, string>;
    created_at: Date | string | null;
}

export interface DirectoryMedia {
    uuid?: UUID;
    name: string;
    path?: string;
    resource?: ResourceIdentifier;
    resource_uuid?: ResourceUUID;
    created_at?: Date;
    created_by: ResourceUUID;
    updated_at?: Date | null;
    updated_by?: string | null;
}

export interface CollectionRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    slug: Slug;
    type: "page" | "post";
    default: boolean;
    /** delivered outside the backend (theme context, member api, api keys, mcp) */
    published: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Collection extends CollectionRaw {
    policy?: Policy[];
    _resource: "collection";
}

export interface CollectionInsert {
    uuid?: Collection["uuid"];
    slug: Collection["slug"];
    type: Collection["type"];
    published?: Collection["published"];
    created_by?: Collection["created_by"] | null | undefined;
}

export interface CollectionUpdate {
    uuid: Collection["uuid"];
    slug: Collection["slug"];
    type: Collection["type"];
    published?: Collection["published"];
    updated_by?: Collection["updated_by"] | null | undefined;
    policy?: ResourceUUID[];
}

export interface PageRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    slug: Slug;
    title: string;
    /** the blocks of the editor, text only - its html is `description_html` */
    description: EditorContent[] | null;
    description_html?: string | null;
    /** the css and js its html needs - within a page of hubsome they come on their own */
    description_css?: string | null;
    description_js?: string | null;
    content: EditorContent[];
    meta_title: string;
    meta_description: string;
    published: boolean;
    restricted: boolean;
    default: boolean;
    search_exclude: boolean;
    sitemap_exclude: boolean;
    param_allow: boolean;
    config: string | Record<string, any>;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: ResourceUUID;
}

export interface PageRawTemplate extends PageRaw {
    [x: string]: any;
}

export interface Page extends PageRaw {
    url: string;
    html: string;
    css: string;
    js: string;
    js_minified: string | null;
    css_minified: string | null;
    /** the css and js of the content alone, without those of its cards - for the website only */
    _inject: EditorContentAsset;
    field: Field[] | null;
    collection: Collection[] | null;
    tag: Tag[] | null;
    policy: Policy[] | null;
    _resource: "page";
}

export interface PageTemplate extends Page {
    [x: string]: any;
}

export interface PageInsert {
    uuid?: Page["uuid"];
    slug: Page["slug"];
    title: Page["title"];
    description?: Page["description"] | EditorContentWritten;
    content?: Page["content"];
    meta_title?: Page["meta_title"];
    meta_description?: Page["meta_description"];
    restricted?: Page["restricted"];
    published?: Page["published"];
    search_exclude?: Page["search_exclude"];
    sitemap_exclude?: Page["sitemap_exclude"];
    param_allow?: Page["param_allow"];
    created_by?: Page["created_by"] | null | undefined;
}

export interface PageTemplateInsert {
    uuid?: Page["uuid"];
    slug: Page["slug"];
    title?: Page["title"];
    description?: Page["description"] | EditorContentWritten;
    content?: Page["content"];
    meta_title?: Page["meta_title"];
    meta_description?: Page["meta_description"];
    restricted?: Page["restricted"];
    published?: Page["published"];
    search_exclude?: Page["search_exclude"];
    sitemap_exclude?: Page["sitemap_exclude"];
    param_allow?: Page["param_allow"];
    created_by?: Page["created_by"] | null | undefined;
}

export interface PageUpdate {
    uuid: Page["uuid"];
    slug?: Page["slug"];
    title?: Page["title"];
    description?: Page["description"] | EditorContentWritten;
    content?: Page["content"];
    meta_title?: Page["meta_title"];
    meta_description?: Page["meta_description"];
    restricted?: Page["restricted"];
    published?: Page["published"];
    search_exclude?: Page["search_exclude"];
    sitemap_exclude?: Page["sitemap_exclude"];
    param_allow?: Page["param_allow"];
    updated_by?: Page["updated_by"] | null | undefined;
    tag?: ResourceUUID[] | null;
    policy?: ResourceUUID[] | null;
    collection?: ResourceUUID[] | null;
    field?: ResourceFieldUpdate[] | null;
}

export type PageTemplateUpdate = PageUpdate;

export interface PostRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    slug: Slug;
    title: string;
    /** the blocks of the editor, text only - its html is `excerpt_html` */
    excerpt: EditorContent[] | null;
    excerpt_html?: string | null;
    /** the css and js its html needs - within a page of hubsome they come on their own */
    excerpt_css?: string | null;
    excerpt_js?: string | null;
    content: EditorContent[];
    meta_title: string | null;
    meta_description: string | null;
    published: boolean;
    restricted: boolean;
    featured: boolean;
    search_exclude: boolean;
    sitemap_exclude: boolean;
    param_allow: boolean;
    config: string | Record<string, any>;
    created_at: Date;
    created_by: ResourceUUID;
    published_at: string | null;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Post extends PostRaw {
    url: string;
    html: string | null;
    css: string | null;
    js: string | null;
    js_minified: string | null;
    css_minified: string | null;
    /** the css and js of the content alone, without those of its cards - for the website only */
    _inject: EditorContentAsset;
    _resource: "post";
    collection?: Collection[];
    field?: Field[] | null;
    tag?: Tag[] | null;
    policy?: Policy[] | null;
    author?: Member[] | null;
}

export interface PostInsert {
    uuid?: Post["uuid"];
    slug: Post["slug"];
    title?: Post["title"];
    excerpt?: Post["excerpt"] | EditorContentWritten;
    content?: Post["content"];
    meta_title?: Post["meta_title"];
    meta_description?: Post["meta_description"];
    published?: Post["published"];
    restricted?: Post["restricted"];
    featured?: Post["featured"];
    search_exclude?: Post["search_exclude"];
    sitemap_exclude?: Post["sitemap_exclude"];
    param_allow?: Post["param_allow"];
    published_at?: Post["published_at"];
    created_by?: Post["created_by"] | null | undefined;
}

export interface PostUpdate {
    uuid: Post["uuid"];
    slug: Post["slug"];
    title?: Post["title"];
    excerpt?: Post["excerpt"] | EditorContentWritten;
    content?: Post["content"];
    meta_title?: Post["meta_title"];
    meta_description?: Post["meta_description"];
    published?: Post["published"];
    restricted?: Post["restricted"];
    featured?: Post["featured"];
    search_exclude?: Post["search_exclude"];
    sitemap_exclude?: Post["sitemap_exclude"];
    param_allow?: Post["param_allow"];
    published_at?: Post["published_at"];
    updated_by?: Post["updated_by"] | null | undefined;
    tag?: ResourceUUID[] | null;
    policy?: ResourceUUID[] | null;
    author?: ResourceUUID[] | null;
    collection?: ResourceUUID[] | null;
    field?: ResourceFieldUpdate[] | null;
}

export type Site = Page | Post;

export interface MailboxRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    /** the identifier of the mailbox */
    title: string;
    description: string;
    /** the name of the sender */
    name: string;
    email: string;
    server: string;
    user: string;
    password: string | null;
    secure: boolean;
    /** defaults to `465` */
    port: number;
    default: boolean;
    active: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Mailbox extends MailboxRaw {
    _resource: "mailbox";
}

export interface MailboxInsert {
    uuid?: Mailbox["uuid"];
    title: Mailbox["title"];
    description?: Mailbox["description"];
    name?: Mailbox["name"];
    email?: Mailbox["email"];
    server?: Mailbox["server"];
    user?: Mailbox["user"];
    password?: Mailbox["password"];
    secure?: Mailbox["secure"];
    port?: Mailbox["port"];
    default?: Mailbox["default"];
    active?: Mailbox["active"];
    created_by?: Mailbox["created_by"] | null | undefined;
}

export interface MailboxUpdate {
    uuid: Mailbox["uuid"];
    title: Mailbox["title"];
    description?: Mailbox["description"];
    name?: Mailbox["name"];
    email?: Mailbox["email"];
    server?: Mailbox["server"];
    user?: Mailbox["user"];
    password?: Mailbox["password"];
    secure?: Mailbox["secure"];
    port: Mailbox["port"];
    default?: Mailbox["default"];
    active?: Mailbox["active"];
    updated_by?: Mailbox["created_by"] | null | undefined;
}

export type MailboxConnectionInformation = Pick<Mailbox, "server" | "secure" | "port" | "user" | "password">;

/** the providers an ai instance talks to - one adapter each */
export type AiInstanceType = "openai_compatible" | "anthropic" | "google";

/** what a model of an ai instance is able to do - found by the connection test */
export type AiCapability = "tools" | "json_schema" | "vision" | "streaming" | "embedding";

/** what an ai instance is used for - the instance of a purpose is taken when a call names no instance */
export type AiPurpose = "default" | "seo" | "content" | "translate" | "media" | "assistant" | (string & {});

/** what only one provider knows - everything every provider has is a column of its own */
export interface AiInstanceConfig {
    /** further headers, e.g. for a gateway */
    header: Record<string, string> | null;
    /** further options handed to the provider with every call, e.g. `{ "top_p": 0.9 }` */
    provider_option: Record<string, unknown> | null;
    /** the models the connection test found at the endpoint - offered for the model fields */
    model_available?: string[] | null;
}

/** the columns of an instance that are written */
export interface AiInstanceWritable {
    description: string | null;
    /** the address of the api, e.g. `http://ollama:11434/v1` - ends before `/chat/completions` */
    base_url: string | null;
    /** stored encrypted - optional for a local server */
    api_key: string | null;
    /** the model of the chat, e.g. `qwen3:14b` */
    model: string | null;
    /** the model of the embeddings, if any */
    model_embedding: string | null;
    /** put in front of every call, after the prompt of the theme */
    system_prompt: string | null;
    temperature: number | null;
    max_output_tokens: number | null;
    /** the tokens the model takes at once - longer content is shortened, null for unknown */
    context_window: number | null;
    /** seconds until a call is aborted */
    timeout: number;
    /** what the model is able to do, null for text only */
    capability: AiCapability[] | null;
    /** what the instance is used for, besides being the default - null for nothing else */
    purpose: AiPurpose[] | null;
    /** whether the content leaves the own infrastructure - `external` is pointed out in the backend */
    data_policy: "local" | "external";
    /** whether prompt and answer are kept in the event of a call - never sent to a webhook */
    log_content: boolean;
    /** tokens per calendar month, null for no limit */
    budget_monthly: number | null;
    /** tokens per calendar month and user, null for no limit - unless `budget_user` names the user */
    budget_user_monthly: number | null;
    /** tokens per calendar month of single users by their uuid - overrides `budget_user_monthly`, null for no limit. null as a whole if no user has one of their own */
    budget_user: Record<ResourceUUID, number | null> | null;
    /** the users the instance answers, by their uuid - null for everyone, also for calls without a user */
    user_allowed: ResourceUUID[] | null;
    /** whether an instance with `user_allowed` also answers calls that are not made for a user of the backend */
    system_allowed: boolean;
    /** calls per minute, null for no limit */
    rate_limit: number | null;
    /** whether an external instance may be sent personal data (members, orders) - a local one always may */
    personal_data_allowed: boolean;
    config: AiInstanceConfig;
    /** takes every call that names neither an instance nor a purpose with an instance of its own */
    default: boolean;
    active: boolean;
}

export interface AiInstanceRaw extends QueryResultRow, AiInstanceWritable {
    id: ID;
    uuid: UUID;
    type: AiInstanceType;
    /** how extensions and the settings refer to the instance */
    code: string;
    name: string;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface AiInstance extends AiInstanceRaw {
    _resource: "ai_instance";
}

/** a property left out keeps its default */
export interface AiInstanceInsert extends Partial<AiInstanceWritable> {
    uuid?: AiInstance["uuid"];
    type: AiInstance["type"];
    code: AiInstance["code"];
    name: AiInstance["name"];
    created_by?: AiInstance["created_by"] | null | undefined;
}

/** a property left out keeps its value - `api_key: null` removes the key */
export interface AiInstanceUpdate extends Partial<AiInstanceWritable> {
    uuid: AiInstance["uuid"];
    type: AiInstance["type"];
    code: AiInstance["code"];
    name: AiInstance["name"];
    updated_by?: AiInstance["updated_by"] | null | undefined;
}

/** what anyone but the administration sees of an instance - without its key */
export interface AiInstancePublic {
    code: string;
    name: string;
    type: AiInstanceType;
    model: string | null;
    capability: AiCapability[];
    purpose: AiPurpose[];
    default: boolean;
    data_policy: AiInstance["data_policy"];
    /** whether it answers chosen users only */
    restricted: boolean;
    /** whether it answers the caller: the user the listener, request or background job runs for, if any */
    allowed: boolean;
}


export interface AiToolCall {
    id: string;
    name: string;
    /** the arguments as the model wrote them - parsed, or the raw text if it is no json */
    arguments: Record<string, unknown> | string;
}

export interface AiMessage {
    role: "system" | "user" | "assistant" | "tool";
    content: string | null;
    /** the calls of tools an assistant message asks for */
    tool_calls?: AiToolCall[];
    /** the call a tool message answers */
    tool_call_id?: string;
    name?: string;
    /** images of a user message, for a model with vision - base64 without a data url prefix */
    image?: { media_type: string; data: string }[];
    /**
     * an assistant message as its provider returned it (e.g. with its thinking blocks) - handed back unchanged when
     * the conversation goes on with the same instance, which some providers require between tool calls
     */
    provider_content?: { type: AiInstanceType; content: unknown };
}

/** a conversation of a user with the assistant of the backend, see ai/assistant.ts */
export interface AiChatRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    title: string;
    state: AiChatState;
    /** counts the times the state was saved */
    version: number;
    created_at: Date;
    /** whose conversation it is */
    created_by: ResourceUUID;
    updated_at: Date;
    updated_by: ResourceUUID | null;
}

/** a line of a conversation as the user reads it */
export interface AiChatEntry {
    kind: "user" | "assistant" | "tool" | "error";
    text: string;
    /**
     * the index of its message in `AiChatState.message`, where the conversation can be cut: an instruction can be written
     * anew, an answer that ended its turn can be gone on from. the other entries have none
     */
    message?: number | null;
}

/** a writing call that waits for the user to confirm it */
export interface AiChatPending {
    call: AiToolCall;
    /** one line for the person, e.g. `delete the page "about"` */
    text: string;
    /** the properties the call sets, shown as badges below the line */
    change: AiToolDescription["change"];
    delete: boolean;
}

/** what is stored of a conversation - what the model gets, what the user reads and the plan that is open */
export interface AiChatState {
    message: AiMessage[];
    entry: AiChatEntry[];
    /** the writing calls of the last answer, waiting for the user */
    pending: AiChatPending[] | null;
    /** the calls of the last answer in their order, as long as not all of their results went to the model */
    call_order: AiToolCall[] | null;
    /** the results that are there already, by the id of the call */
    result_held: Record<string, string> | null;
    /** the instance the user chose for it - null for the one of the purpose `assistant` */
    instance: ResourceUUID | null;
    /** a tool read or wrote data of people in it - it is not handed to an external instance that may not get them */
    personal_data: boolean;
}

export interface AiTool {
    name: string;
    description: string;
    /** a json schema of the arguments */
    parameters: Record<string, unknown>;
}

export interface AiUsage {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
}

export interface AiCallOptions {
    /** the code of the instance - otherwise the one of the purpose, otherwise the default */
    instance?: string;
    purpose?: AiPurpose;
    temperature?: number;
    max_tokens?: number;
    /** e.g. `de` - the answer is asked for in this language */
    locale?: string;
    signal?: AbortSignal;
    /** who calls, recorded with the event - the code of an extension, `core` by default */
    source?: string;
    /** the user or member the call is made for, recorded with the event */
    created_by?: ResourceUUID | null;
    /** further options handed to the provider as they are, e.g. `top_p` */
    provider_option?: Record<string, unknown>;
    /** the call holds personal data (members, orders) - refused by an external instance that may not get it */
    personal_data?: boolean;
}

/** the options of a streamed chat - `on_text` gets every piece of the answer as it arrives */
export interface AiStreamOptions extends AiChatOptions {
    on_text?: (delta: string) => void;
}

/** who a tool of the ai runs for - a user of the backend with the components of their role, or an api key */
export interface AiToolActor {
    kind: "user" | "api";
    uuid: ResourceUUID;
    /** whether the actor may act on a resource - by the components of the role or the permissions of the key */
    can: (resource: string, action: keyof APIConfigPermission) => boolean;
}

/** a writing call for the person who confirms it, with the properties it sets apart from the sentence */
export interface AiToolDescription {
    /** one line, e.g. `change the page "about"` */
    text: string;
    /** the properties the call sets, each shown as a badge - `value` as it is shown, null for the name alone */
    change: { name: string; value: string | null }[] | null;
}

/** a tool the assistant of the backend (and, with `mcp`, the mcp server) may call */
export interface AiToolDefinition {
    name: string;
    description: string;
    /** a json schema of the arguments */
    parameters: Record<string, unknown>;
    /** the resource the tool acts on and what it does to it - checked against the actor before it runs */
    resource: string;
    action: keyof APIConfigPermission;
    /** also offered by the mcp server to api keys - only the assistant of the backend otherwise */
    mcp?: boolean;
    /** the tool reads personal data (members, orders) - see `AiCallOptions.personal_data` */
    personal_data?: boolean;
    /** who registered it - `core` or the code of an extension */
    source?: string;
    /** for the person who confirms a writing call: one line, e.g. `delete the page "about"`, or the line and the properties it sets */
    describe?: (argument: Record<string, any>) => string | AiToolDescription;
    run: (argument: Record<string, any>, actor: AiToolActor) => Promise<unknown> | unknown;
}

export interface AiChatOptions extends AiCallOptions {
    tools?: AiTool[];
    tool_choice?: "auto" | "none" | "required" | { name: string };
    /** a json schema the answer has to follow - see `ai/structured` */
    json_schema?: { name: string; schema: Record<string, unknown> };
}

export interface AiChatResponse {
    message: AiMessage;
    tool_calls: AiToolCall[];
    finish_reason: string | null;
    usage: AiUsage | null;
    model: string | null;
    /** the code of the instance that answered */
    instance: string;
}

export interface AiEmbedResponse {
    embedding: number[][];
    usage: AiUsage | null;
    model: string | null;
    instance: string;
}

/** what the connection test of an instance found */
export interface AiInstanceTestResult {
    ok: boolean;
    model: string[];
    capability: AiCapability[];
    duration_ms: number;
    error: string | null;
}

export interface TokenRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    type: TokenType;
    /** the token itself - or its sha-256 for the types in `tokenTypeHashed` */
    token: string;
    /** a recognizable part of a hashed token (e.g. "a1b2…f9e0") - null for a token stored in plain text */
    hint: string | null;
    /** what a token is called by whoever created it, e.g. the client using it */
    name: string | null;
    /** what a `generic` token is for - null for every other type */
    scope: string | null;
    config: Record<string, any> | null;
    created_at: Date;
    expires_at: string;
    /** when an `access` token last opened a request - null for every other type, and for one never used */
    last_used_at: Date | null;
}

export interface Token extends TokenRaw {
    _resource: "token";
}

interface TokenInsertBase {
    uuid?: Token["uuid"];
    resource: Token["resource"];
    resource_uuid: Token["resource_uuid"];
    token: Token["token"];
    name?: Token["name"];
    config?: Token["config"];
    expires_at?: Date;
}

/** only a `generic` token carries a scope - and it always has to */
export type TokenInsert =
    | (TokenInsertBase & { type: "generic"; scope: string })
    | (TokenInsertBase & { type: Exclude<TokenType, "generic">; scope?: never });

export interface PasskeyRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    credential_id: string;
    public_key: string;
    counter: number;
    device_type: PasskeyDeviceType;
    backed_up: boolean;
    transports: string[] | null;
    name: string | null;
    created_at: Date;
    last_used_at: string | null;
}

/** the second factor of an account that signs in with a password */
export interface TwoFactorRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    /** base32, encrypted */
    secret: string;
    /** sha-256 hashes of the unused recovery codes */
    recovery_code: string[] | null;
    active: boolean;
    last_step: number | null;
    created_at: Date;
    confirmed_at: Date | null;
    last_used_at: Date | null;
}

/** what a page or the backend may know of the second factor of an account - never its secret */
export interface TwoFactorStatus {
    active: boolean;
    confirmed_at: Date | null;
    last_used_at: Date | null;
    /** how many recovery codes are left */
    recovery_count: number;
}

export interface Passkey extends PasskeyRaw {
    _resource: "passkey";
}

export interface PasskeyInsert {
    uuid?: Passkey["uuid"];
    resource: Passkey["resource"];
    resource_uuid: Passkey["resource_uuid"];
    credential_id: Passkey["credential_id"];
    public_key: Passkey["public_key"];
    counter: Passkey["counter"];
    device_type: Passkey["device_type"];
    backed_up: Passkey["backed_up"];
    transports?: Passkey["transports"];
    name?: Passkey["name"];
}

export interface MemberRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    business_uuid: ResourceUUID | null;
    /** nullable in the schema - nothing forces a gender on a member, a signup never asks for one */
    gender_uuid: ResourceUUID | null;
    first_name: string;
    last_name: string;
    email: string;
    password: string | null;
    active: boolean;
    slug: Slug | null;
    page_uuid: ResourceUUID | null;
    sitemap_exclude: boolean;
    data: Record<string,any> | null;
    /** the language the member signed up in - the mails nobody asked for are written in it. null for the default */
    mail_locale?: string | null;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Member extends MemberRaw {
    /**
     * whether a password login is set up for this member
     */
    has_password: boolean;
    /** whether a signin with the password asks for a code of an authenticator app, see hook/two-factor */
    has_two_factor: boolean;
    business?: Business | null;
    event?: Event[] | null;
    field?: Field[] | null;
    gender: Gender | null;
    _resource: "member";
}

export interface MemberRawTemplate extends MemberRaw {
    [x: string]: any;
}

export interface MemberTemplate extends Member {
    [x: string]: any;
}

export interface MemberInsert {
    uuid?: MemberRaw["uuid"];
    business_uuid?: MemberRaw["business_uuid"];
    gender_uuid?: MemberRaw["gender_uuid"];
    first_name: MemberRaw["first_name"];
    last_name: MemberRaw["last_name"];
    email: MemberRaw["email"];
    password?: MemberRaw["password"];
    slug?: MemberRaw["slug"];
    page_uuid?: MemberRaw["page_uuid"];
    sitemap_exclude?: MemberRaw["sitemap_exclude"];
    mail_locale?: string | null;
    active?: MemberRaw["active"];
    created_by?: MemberRaw["created_by"] | null | undefined;
}

export interface MemberTemplateInsert {
    uuid?: Member["uuid"];
    business_uuid?: Member["business_uuid"];
    gender_uuid?: Member["gender_uuid"];
    first_name?: Member["first_name"];
    last_name?: Member["last_name"];
    email: Member["email"];
    password?: Member["password"];
    slug?: Member["slug"];
    page_uuid?: Member["page_uuid"];
    sitemap_exclude?: Member["sitemap_exclude"];
    mail_locale?: string | null;
    active?: Member["active"];
    created_by?: Member["created_by"] | null | undefined;
}

export interface MemberUpdate {
    uuid: Member["uuid"];
    business_uuid?: Member["business_uuid"];
    gender_uuid: Member["gender_uuid"];
    first_name: Member["first_name"];
    last_name: Member["last_name"];
    email: Member["email"];
    slug?: Member["slug"];
    page_uuid?: Member["page_uuid"];
    sitemap_exclude?: Member["sitemap_exclude"];
    /** left out, it stays as it is */
    mail_locale?: string | null;
    active?: Member["active"];
    updated_by?: Member["updated_by"] | null | undefined;
    field?: ResourceFieldUpdate[] | null;
}

export interface MemberTemplateUpdate {
    uuid: Member["uuid"];
    business_uuid?: Member["business_uuid"];
    gender_uuid?: Member["gender_uuid"];
    first_name?: Member["first_name"];
    last_name?: Member["last_name"];
    email: Member["email"];
    slug?: Member["slug"];
    page_uuid?: Member["page_uuid"];
    sitemap_exclude?: Member["sitemap_exclude"];
    /** left out, it stays as it is */
    mail_locale?: string | null;
    active?: Member["active"];
    updated_by?: Member["updated_by"] | null | undefined;
}

export interface MembershipRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    name: string;
    /** the blocks of the editor, text only - its html is `description_external_html` */
    description_external: EditorContent[] | null;
    description_external_html?: string | null;
    /** the css and js its html needs - within a page of hubsome they come on their own */
    description_external_css?: string | null;
    description_external_js?: string | null;
    description_internal: EditorContent[] | null;
    description_internal_html?: string | null;
    /** the css and js its html needs - within a page of hubsome they come on their own */
    description_internal_css?: string | null;
    description_internal_js?: string | null;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Membership extends MembershipRaw {
    _resource: "membership";
}

export interface MembershipInsert {
    uuid?: Membership["uuid"];
    name: Membership["name"];
    description_external?: Membership["description_external"] | EditorContentWritten;
    description_internal?: Membership["description_internal"] | EditorContentWritten;
    created_by?: Membership["created_by"] | null | undefined;
}

export interface MembershipUpdate {
    uuid: Membership["uuid"];
    name: Membership["name"];
    description_external?: Membership["description_external"] | EditorContentWritten;
    description_internal?: Membership["description_internal"] | EditorContentWritten;
    updated_by?: Membership["updated_by"] | null | undefined;
}

export interface UserRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    business_uuid: ResourceUUID | null;
    role_uuid: ResourceUUID;
    gender_uuid: ResourceUUID;
    first_name: string;
    last_name: string;
    email: string;
    /** the scrypt hash of the password of a password signin - null in the cache */
    password: string | null;
    active: boolean;
    config: UserConfig;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface User extends UserRaw {
    _resource: "user";
    /** whether a password signin is set up for this user */
    has_password: boolean;
    /** whether a signin with the password asks for a code of an authenticator app, see hook/two-factor */
    has_two_factor: boolean;
    business: Business;
    gender: Gender | null;
    role: Role;
}

export interface UserInsert {
    uuid?: User["uuid"];
    gender_uuid?: User["gender_uuid"];
    first_name: User["first_name"];
    last_name: User["last_name"];
    email: User["email"];
    business_uuid?: User["business_uuid"];
    role_uuid: User["role_uuid"];
    active?: User["active"];
    config?: User["config"];
    created_by?: User["created_by"] | null | undefined;
}

export interface UserUpdate {
    uuid: User["uuid"];
    gender_uuid?: User["gender_uuid"];
    first_name: User["first_name"];
    last_name: User["last_name"];
    email: User["email"];
    business_uuid?: User["business_uuid"];
    role_uuid: User["role_uuid"];
    active?: User["active"];
    config?: User["config"];
    updated_by?: User["updated_by"] | null | undefined;
}

export interface UserConfig {
    /** the language of the backend - `auto` follows the browser */
    locale: "auto" | "de" | "en";
    theme: {
        color: "light" | "dark" | "auto";
    };
    layout: {
        aside: {
            open: boolean;
        };
        navigation: {
            open: boolean;
        };
        file: {
            browser: {
                layout: "list" | "grid";
            };
        };
        /** missing in a config stored before the cards could be minimized */
        editor?: {
            card: {
                /** the ids of the cards of the editor the user has minimized (`EditorContent.id`) - the latest last */
                minimized: string[];
            };
            /** the preview of the content as the user left it - missing in a config stored before there was one */
            preview?: UserConfigEditorPreview;
        };
    };
}

/**
 * the preview of the content of a page or post (partial content-preview): between the editor and its settings (split),
 * instead of them (only) or closed, at the width of a device. `shown` is the mode it opens in again once it was closed
 */
export type UserConfigEditorPreview = {
    mode: "off" | "split" | "only";
    width: "desktop" | "tablet" | "mobile";
    shown: "split" | "only";
};

export interface APIConfigPermission {
    create: boolean;
    read: boolean;
    update: boolean;
    delete: boolean;
}

/**
 * controls which properties of a resource are part of an api response
 * - `exclude`: the listed keys are removed on every level, including nested resources
 * - `include`: only the listed keys of the returned resources are kept, the values of these keys are returned as a whole
 */
export interface APIConfigProperty {
    mode: "include" | "exclude";
    key: string[] | null;
}

/**
 * property settings of a single resource or custom endpoint
 * - without a mode the global setting in `config.property` applies
 * - with a mode it replaces the global setting for this resource
 */
export interface APIConfigResourceProperty {
    mode: APIConfigProperty["mode"] | null;
    key: APIConfigProperty["key"];
}

export interface APIConfigResource {
    active: boolean;
    filter: {
        query: string | null;
    };
    property: APIConfigResourceProperty;
    permission: APIConfigPermission;
}

export interface APIRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    resource: ResourceIdentifier | null;
    resource_uuid: ResourceUUID | null;
    name: string;
    description: string | null;
    rate_limit: number | null;
    config: API["config"];
    active: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface API extends APIRaw {
    config: {
        access: {
            permission: APIConfigPermission;
            /**
             * whether the key reaches the administration: users, roles, policies, api keys, webhooks, mailboxes,
             * scripts, settings and themes (see `apiNativeResource`). set in the backend
             * only - no api key sets it, not even an admin key
             */
            admin?: boolean;
            /**
             * whether the key reaches the items that are not published (`published` of the item)
             * - false: only what is delivered outside the backend, like a theme gets it.
             * not set: false - a key reaches them only when it is decided for on purpose, like `admin`
             */
            unpublished?: boolean;
        };
        property: APIConfigProperty;
        resource: Record<ResourceIdentifier, APIConfigResource>;
    };
    _resource: "api";
    article: Article[];
    business: Business[];
    file: File[];
    member: Member[];
    membership: Membership[];
    page: Page[];
    post: Post[];
    role: Role[];
    user: User[];
    /** the access tokens of the api, newest first - see `APIToken` */
    token: APIToken[];
}

/**
 * an access token of an api as it is handed around - without the token, which is only stored as
 * its hash and shown once, when it is created (`token/access/create`). the `hint` tells them apart
 */
export type APIToken = Omit<Token, "token">;

export interface APIInsert {
    uuid?: API["uuid"];
    name?: API["name"];
    description?: API["description"];
    rate_limit?: API["rate_limit"];
    resource?: API["resource"];
    resource_uuid?: API["resource_uuid"];
    active?: API["active"];
    config?: API["config"];
    created_by?: API["created_by"] | null | undefined;
}

export interface APIUpdate {
    uuid: API["uuid"];
    name?: API["name"];
    description?: API["description"];
    rate_limit?: API["rate_limit"];
    resource?: API["resource"];
    resource_uuid?: API["resource_uuid"];
    active?: API["active"];
    config: API["config"];
    updated_by?: API["updated_by"] | null | undefined;
    article?: UUID[] | null;
    business?: UUID[] | null;
    cart?: UUID[] | null;
    file?: UUID[] | null;
    member?: UUID[] | null;
    membership?: UUID[] | null;
    page?: UUID[] | null;
    post?: UUID[] | null;
    role?: UUID[] | null;
    user?: UUID[] | null;
    order?: UUID[] | null;
    /** entity-scoping selections for custom resources, keyed by resource code */
    [key: string]: any;
}

export interface APIProcessResult {
    status: "error" | "success";
    time: string;
    data?: any;
    error?: any;
}

export interface APIProcessResultSuccess extends APIProcessResult {
    status: "success";
    data: any;
}

export interface APIProcessResultError extends APIProcessResult {
    status: "error";
    error: any;
}

/** a request of an older version of the api */
export interface ApiVersionContext {
    /** the version the client asked for */
    version: number;
    /** the resource of hubsome the request is for (e.g. `article`), null for an extension or a custom resource */
    resource: string | null;
    /** the http status of the answer */
    status?: number;
}

export interface ApiVersionChange {
    /** the version the change came with - it is laid back for every version below */
    version: number;
    /** what changed, for the docs and the log */
    description: string;
    /** the resources of hubsome the change touches */
    resource: string[];
    /** a request of the version before, lifted to this one (the parsed body) */
    request?: (body: unknown, context: ApiVersionContext) => unknown;
    /** an answer of this version (the whole envelope: status, time, data or error, code), laid back to the one before */
    response?: (body: Record<string, unknown>, context: ApiVersionContext) => Record<string, unknown>;
}

export interface OrderRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    reference_number: string;
    resource_uuid: ResourceUUID;
    resource: ResourceIdentifier;
    shipment_street: string;
    shipment_street_number: string;
    shipment_city: string;
    shipment_postal_code: string;
    shipment_country_uuid: ResourceUUID;
    invoice_street: string;
    invoice_street_number: string | null;
    invoice_city: string;
    invoice_postal_code: string;
    invoice_country_uuid: ResourceUUID;
    /** more of an article was sold than it had in stock (paid before hubsome could check, e.g. stripe) */
    stock_oversold: boolean;
    /** what the order took off the stock - given back when it is cancelled */
    stock_change: { uuid: ResourceUUID; amount: number }[] | null;
    /** the stock was given back (cancelled) */
    stock_released: boolean;
    status: OrderStatus;
    source: "core" | "api" | "extension";
    /** where the mails of the order go - the address the buyer gave, or the one of the payment provider */
    email: string | null;
    /** who the invoice is addressed to - a person or a company */
    invoice_name: string | null;
    /** who the order is shipped to */
    shipment_name: string | null;
    /** the language of the buyer when they ordered - the mails of the order are written in it */
    locale: string | null;
    /** how the order is paid - set for every order of a checkout of hubsome */
    payment_method_uuid: ResourceUUID | null;
    /** the code of the voucher the order was placed with */
    voucher_code: string | null;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export type OrderStatus =
    | "pending"
    | "cancelled"
    | "confirmed"
    | "processing"
    | "shipped"
    | "delivered"
    | "closed";

export interface Order extends OrderRaw {
    _resource: "order";
    field: Field[] | null;
    article: OrderArticle[];
    cart: Cart;
    payment: Payment[] | null;
    issuer: SessionIssuerResourceFrontend | SessionIssuerResourceBackend;
    /** the payment method of `payment_method_uuid` */
    payment_method: PaymentMethod | null;
    /** the invoices of the order and their cancellations - the document is `order/invoice/get-pdf` */
    invoice: Pick<Invoice, "uuid" | "reference_number" | "type" | "invoice_uuid" | "created_at">[] | null;
    /** the invoice that was not cancelled - an order has one at a time */
    invoice_open: ResourceUUID | null;
    total: {
        /** what is paid - after the discount of a voucher */
        net: {
            price_sales: number;
        };
        gross: {
            price_sales: number;
        };
        tax: OrderTaxItem[];
        amount: number;
        /** before the discount - the same as `net` and `gross` without one */
        subtotal: {
            net: { price_sales: number };
            gross: { price_sales: number };
        };
        /** what the voucher took off, `null` without one */
        discount: CartDiscount | null;
    };
}

export type InvoiceType = "invoice" | "cancellation";

/** a postal address as it is printed on an invoice - the country by its name */
export interface InvoiceAddress {
    name: string | null;
    street: string | null;
    street_number: string | null;
    postal_code: string | null;
    city: string | null;
    country: string | null;
}

/** who writes an invoice, as it is printed on it - the business of the invoices (`setting.core.invoice.business`) */
export interface InvoiceSeller extends InvoiceAddress {
    tax_number: string | null;
    vat_id: string | null;
    email: string | null;
    phone: string | null;
    bank_holder: string | null;
    bank_iban: string | null;
    bank_bic: string | null;
}

/** what an invoice says - kept as it was when the invoice was made, whatever changes later */
export interface InvoiceData {
    /** the language and the currency the invoice is written in */
    locale: string;
    currency: string;
    /** the day of the invoice (`yyyy-mm-dd`), in the time zone of the instance */
    date: string;
    /** the day the payment is due - null for one that is paid, or without `due_days` */
    due_date: string | null;
    /** whether the order was paid when the invoice was made */
    paid: boolean;
    seller: InvoiceSeller;
    buyer: InvoiceAddress & { email: string | null };
    order: {
        uuid: ResourceUUID;
        reference_number: string;
        /** the day of the order (`yyyy-mm-dd`) */
        date: string;
    };
    payment_method: { name: string; type: string } | null;
    line: {
        name: string;
        reference_number: string | null;
        comment: string | null;
        amount: number;
        tax_rate: number;
        /** net, for one */
        price: number;
        /** net, for all of them - before the discount */
        total: number;
        /** the share of the voucher in this line, net */
        discount: number;
    }[];
    total: {
        subtotal: number;
        discount: number;
        net: number;
        tax: OrderTaxItem[];
        gross: number;
    };
    voucher_code: string | null;
    note: string | null;
    /** on a cancellation: the invoice it takes back. its amounts are negative */
    cancelled: { reference_number: string; date: string } | null;
}

export interface InvoiceRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    reference_number: string;
    type: InvoiceType;
    order_uuid: ResourceUUID;
    /** the invoice a cancellation takes back */
    invoice_uuid: ResourceUUID | null;
    data: InvoiceData;
    /** taken from `data` when the invoice is made - null on an invoice from before they were kept */
    date: string | null;
    due_date: string | null;
    paid: boolean | null;
    currency: string | null;
    total_net: number | null;
    total_gross: number | null;
    buyer_name: string | null;
    buyer_email: string | null;
    created_at: Date;
    created_by: string;
}

export interface Invoice extends InvoiceRaw {
    _resource: "invoice";
}

export interface InvoiceInsert {
    uuid?: ResourceUUID;
    reference_number: string;
    type: InvoiceType;
    order_uuid: ResourceUUID;
    invoice_uuid?: ResourceUUID | null;
    data: InvoiceData;
    created_by?: string | null;
}

export interface OrderInsert {
    uuid?: Order["uuid"];
    reference_number?: Order["reference_number"];
    resource: Order["resource"];
    resource_uuid: Order["resource_uuid"];
    shipment_street?: Order["shipment_street"];
    shipment_street_number?: Order["shipment_street_number"];
    shipment_city?: Order["shipment_city"];
    shipment_postal_code?: Order["shipment_postal_code"];
    shipment_country_uuid?: Order["shipment_country_uuid"];
    invoice_street?: Order["invoice_street"];
    invoice_street_number?: Order["invoice_street_number"];
    invoice_city?: Order["invoice_city"];
    invoice_postal_code?: Order["invoice_postal_code"];
    invoice_country_uuid?: Order["invoice_country_uuid"];
    status: Order["status"];
    source: Order["source"];
    email?: Order["email"];
    invoice_name?: Order["invoice_name"];
    shipment_name?: Order["shipment_name"];
    locale?: Order["locale"];
    payment_method_uuid?: Order["payment_method_uuid"];
    voucher_code?: Order["voucher_code"];
    article?: Order["article"];
}

export interface OrderUpdate {
    uuid: Order["uuid"];
    reference_number?: Order["reference_number"];
    resource: Order["resource"];
    resource_uuid: Order["resource_uuid"];
    shipment_street?: Order["shipment_street"];
    shipment_street_number?: Order["shipment_street_number"];
    shipment_city?: Order["shipment_city"];
    shipment_postal_code?: Order["shipment_postal_code"];
    shipment_country_uuid?: Order["shipment_country_uuid"];
    invoice_street?: Order["invoice_street"];
    invoice_street_number?: Order["invoice_street_number"];
    invoice_city?: Order["invoice_city"];
    invoice_postal_code?: Order["invoice_postal_code"];
    invoice_country_uuid?: Order["invoice_country_uuid"];
    status: Order["status"];
}

/** the stock of the articles of a new order - see `order/create-from-cart` and `order/create` */
export interface OrderStockOptions {
    /**
     * what happens to the stock of the articles (see hook/article/stock/shared.ts):
     * - `reserve` (default): reduced, an article that can not be bought in its amount stops the order (`StockError`)
     * - `oversell`: reduced, but the order is not stopped - it was paid already (stripe, the renewal of a
     *   subscription). the stock may become negative, the order is marked as `stock_oversold`
     * - `reserved`: reduced before by the caller (paypal before the capture, the reservation of a checkout of stripe) -
     *   `stock_change` is what it took
     */
    stock?: "reserve" | "oversell" | "reserved";
    /** with `reserved`: what the caller took off the stock, given back if the order can not be made */
    stock_change?: StockChange[];
}

/** when an item goes online or offline on its own - of any resource with `published`, see `publication/schedule` */
export interface PublicationRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    publish_at: Date | null;
    unpublish_at: Date | null;
    created_at: Date;
    created_by: string;
}

/** a version of a page, a post, a template or an item of a custom resource - its state after a change, see hook/revision/shared.ts */
export interface RevisionRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    data: Record<string, unknown>;
    created_at: Date;
    created_by: string;
    created_by_resource?: string | null;
}

/** a version as a list shows it, without its data */
export type Revision = Omit<RevisionRaw, "data">;

/** the stock a cart holds while its buyer pays at a provider, see hook/cart/reservation.ts */
export interface StockReservationRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    cart_uuid: ResourceUUID;
    payment_method_uuid: ResourceUUID;
    checkout_id: string | null;
    /** the order of a checkout whose payment takes days (e.g. a direct debit), made with the stock already */
    order_uuid: ResourceUUID | null;
    stock_change: StockChange[];
    expires_at: Date | null;
    created_at: Date;
}

export interface OrderTaxItem {
    rate: number;
    total: number;
}

export interface OrderArticleSnapshot {
    amount: number;
    price_sales: number;
    price_cost: number;
    total: {
        net: {
            price_sales: number;
            price_cost: number;
        };
    };
    tax_rate: number;
    currency: string;
    name: string;
    reference_number: Article["reference_number"];
    comment: string;
    /** what a voucher took off the line, net - left out for an order without a voucher */
    discount?: { net: number } | null;
}

export interface BackupRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    file_uuid: ResourceUUID;
    name: string;
    resource: ResourceIdentifier;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Backup extends BackupRaw {
    _resource: "backup";
}

export interface BackupInsert {
    uuid?: Backup["uuid"];
    file_uuid: Backup["file_uuid"];
    name: Backup["name"];
    resource?: Backup["resource"];
    created_by?: Backup["created_by"] | null | undefined;
}

/** keys of the keyring, encrypted with a passphrase - see `wrapKeys` */
export interface BackupKeyWrapped {
    kdf: "scrypt";
    N: number;
    r: number;
    p: number;
    /** base64 */
    salt: string;
    iv: string;
    tag: string;
    /** the keys as json, `{ <id>: <key, base64> }` */
    data: string;
}

export interface BackupDataset {
    meta: {
        created_at: Date;
        app: AppConfig;
        /** the ids of the keys the encrypted values of the backup need - missing in a backup from before the keyring */
        key?: string[];
        /** the keys themselves, if the backup was downloaded with a passphrase */
        key_wrapped?: BackupKeyWrapped;
    };
    /** indicates during restoring a backup, that items have been deleted from the cached backup dataset since they were excluded by the user from restoring */
    modified?: boolean;
    /** a copy of all selected database datasets grouped by table name */
    data: {
        [x: ResourceIdentifier]: any;
        api?: APIRaw | null;
        article?: ArticleRaw[]| null;
        backup?: BackupRaw[] | null;
        business?: BusinessRaw[] | null;
        cart?: CartRaw[] | null;
        collection?: CollectionRaw[] | null;
        component?: ComponentRaw[] | null;
        cookie?: CookieRaw[] | null;
        country?: CountryRaw[] | null;
        currency?: CurrencyRaw[] | null;
        event?: EventRaw[] | null;
        extension?: ExtensionRaw[] | null;
        field: FieldRaw[] | null;
        file?: FileRaw[] | null;
        gender?: GenderRaw[] | null;
        global?: GlobalRaw[] | null;
        guest?: GuestRaw[] | null;
        locale?: LocaleRaw[] | null;
        mailbox?: MailboxRaw[] | null;
        member?: MemberRaw[] | null;
        membership?: MembershipRaw[] | null;
        navigation?: NavigationRaw[] | null;
        order?: OrderRaw[] | null;
        page?: PageRaw[] | null;
        payment?: PaymentRaw[] | null;
        payment_method?: PaymentMethodRaw[] | null;
        policy?: PolicyRaw[] | null;
        post?: PostRaw[] | null;
        promotion?: PromotionRaw[] | null;
        resource: ResourceRaw[] | null;
        resource_has_resource: ResourceHasResourceRaw[] | null;
        role?: RoleRaw[] | null;
        script?: ScriptRaw[] | null;
        section?: SectionRaw[] | null;
        session?: null;
        setting?: SettingRaw[];
        share?: ShareRaw[] | null;
        tag?: TagRaw[] | null;
        tax_rate?: TaxRateRaw[] | null;
        template?: TemplateRaw[] | null;
        theme?: ThemeRaw[] | null;
        token?: TokenRaw[] | null;
        unit?: UnitRaw[] | null;
        user?: UserRaw[] | null;
        voucher?: VoucherRaw[] | null;
    };
}

export type BrowserScreenshotOptions = {
    /** the width of the viewport in css pixels, 320 to 3840 - defaults to 1440 */
    width?: number;
    /** the height of the viewport in css pixels, 320 to 2160 - defaults to 900 */
    height?: number;
    /** the device pixel ratio, 1 to 3 - defaults to 1 */
    scale?: number;
    /** defaults to `png` */
    format?: "png" | "jpeg" | "webp";
    /** `jpeg` and `webp` only, 1 to 100 - defaults to 80 */
    quality?: number;
    /** the color scheme the page is shown in - defaults to the one of the page */
    color_scheme?: "light" | "dark";
    /** how long the whole screenshot may take in milliseconds, 5000 to 60000 - defaults to 20000 */
    timeout?: number;
    /** how long to wait after the page has loaded and its network has come to rest, 0 to 5000 - defaults to 500 */
    wait?: number;
};

export interface BackupRestoreOptions {
    mode: "overwrite" | "merge";
    clear_timestamp: boolean;
    ignore_unknown_fields: boolean;
    /** the passphrase the backup was downloaded with */
    passphrase?: string | null;
}

export interface CookieRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    code: string;
    name: string;
    type: "essential" | "functional" | "performance" | "marketing";
    /** the blocks of the editor, text only - its html is `description_html` */
    description: EditorContent[] | null;
    description_html?: string | null;
    /** the css and js its html needs - within a page of hubsome they come on their own */
    description_css?: string | null;
    description_js?: string | null;
    business_uuid: ResourceUUID;
    necessary: boolean;
    active: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Cookie extends CookieRaw {
    _resource: "cookie";
}

export interface CookieInsert {
    uuid?: Cookie["uuid"];
    code: Cookie["code"];
    type: Cookie["type"];
    name: Cookie["name"];
    description?: Cookie["description"] | EditorContentWritten;
    business_uuid?: Cookie["business_uuid"];
    necessary?: Cookie["necessary"];
    active?: Cookie["active"];
    created_by?: Cookie["created_by"] | null | undefined;
}

export interface CookieUpdate {
    uuid: Cookie["uuid"];
    code: Cookie["code"];
    type: Cookie["type"];
    name: Cookie["name"];
    description?: Cookie["description"] | EditorContentWritten;
    business_uuid?: Cookie["business_uuid"];
    necessary?: Cookie["necessary"];
    active?: Cookie["active"];
    updated_by?: Cookie["created_by"] | null | undefined;
}

export interface CountryRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    name: string;
    language: string;
    continent:
    | "Europe"
    | "Asia"
    | "North America"
    | "South America"
    | "Australia"
    | "Africa"
    | "Antarctica";
    locale: string;
    iso_code_a2: string;
    iso_code_a3: string;
    currency_uuid: ResourceUUID;
}

export interface Country extends CountryRaw {
    _resource: "country";
    currency: Currency;
    locale_region: string;
}

export interface CountryInsert {
    uuid?: Country["uuid"];
    name: Country["name"];
    language: Country["language"];
    continent: Country["continent"];
    locale: Country["locale"];
    iso_code_a2: Country["iso_code_a2"];
    iso_code_a3: Country["iso_code_a3"];
    currency_uuid?: Country["currency_uuid"];
}

export interface CountryUpdate {
    uuid: Country["uuid"];
    name: Country["name"];
    language: Country["language"];
    continent: Country["continent"];
    locale: Country["locale"];
    iso_code_a2: Country["iso_code_a2"];
    iso_code_a3: Country["iso_code_a3"];
    /** `null` removes the currency from the country. */
    currency_uuid: Country["currency_uuid"] | null;
}

export interface FieldRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    code: string;
    resource: ResourceIdentifier;
    type:
    | "text"
    | "html"
    | "editor"
    | "json"
    | "variable"
    | "decimal"
    | "decimal_precise"
    | "integer"
    | "boolean"
    | "select"
    | "select_custom"
    | "multi_select"
    | "media"
    | "multi_media"
    | "file"
    | "date"
    | "color";
    /** the selectable elements for fields of type `multi_select` */
    source_resource?: CoreResource | ResourceIdentifier | null;
    source_option?: string[] | null;
    name: string;
    description: string | null;
    prefix: string | null;
    suffix: string | null;
    localize: boolean;
    api_exclude: boolean;
    /** where the field shows in the backend - the ones with a position first (lowest on top), then the others */
    position: number | null;
    /**
     * for a relation field (`select`, `multi_select`): what happens to an item pointing here when the item it points
     * at is deleted - `cascade` deletes it as well, `nullify` empties the field, `restrict` refuses the delete. null
     * does nothing, as before (the reference stays, pointing at nothing)
     */
    on_delete?: FieldOnDelete | null;
    unique: boolean;
    required: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: ResourceUUID;
}

export interface Field extends FieldRaw {
    _resource: "field";
}

export interface FieldInsert {
    uuid?: Field["uuid"];
    resource: Field["resource"];
    type: Field["type"];
    source_resource?: Field["source_resource"];
    source_option?: Field["source_option"];
    code: Field["code"];
    name: Field["name"];
    description?: Field["description"];
    prefix?: Field["prefix"];
    suffix?: Field["suffix"];
    unique?: Field["unique"];
    localize?: Field["localize"];
    required?: Field["required"];
    on_delete?: Field["on_delete"];
    position?: Field["position"];
    created_by?: Field["created_by"] | null | undefined;
}

export interface FieldUpdate {
    uuid: Field["uuid"];
    resource: Field["resource"];
    type: Field["type"];
    source_resource?: Field["source_resource"];
    source_option?: Field["source_option"];
    code: Field["code"];
    name: Field["name"];
    description?: Field["description"];
    prefix?: Field["prefix"];
    suffix?: Field["suffix"];
    localize?: Field["localize"];
    unique?: Field["unique"];
    required?: Field["required"];
    position?: Field["position"];
    updated_by?: Field["updated_by"] | null | undefined;
}

export interface ResourceFieldUpdate {
    code: Field["code"];
    value: Field["value"];
}

export interface ThemeRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    file_uuid: ResourceUUID;
    name: string;
    version: string;
    description: string;
    author: string;
    license: string;
    config: ThemeConfig;
    active: boolean;
    default: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Theme extends ThemeRaw {
    _resource: "theme";
    file: File & {
        path_absolute: string;
    };
}

export interface ThemeInsert {
    uuid?: Theme["uuid"];
    file_uuid: Theme["file_uuid"];
    name: Theme["name"];
    version: Theme["version"];
    description: Theme["description"];
    author: Theme["author"];
    license: Theme["license"];
    config: Theme["config"];
    active: Theme["active"];
    created_by?: Theme["created_by"] | null | undefined;
}

export interface GlobalRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    code: string;
    name: string;
    value: string;
    localize: boolean;
    description: string;
    encrypt: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Global extends GlobalRaw {
    _resource: "global";
}

export interface GlobalInsert {
    uuid?: Global["uuid"];
    code: Global["code"];
    value?: Global["value"];
    name?: Global["name"];
    description?: Global["description"];
    localize?: Global["localize"];
    encrypt?: Global["encrypt"];
    created_by?: Global["created_by"] | null | undefined;
}

export interface GlobalUpdate {
    uuid: Global["uuid"];
    code: Global["code"];
    value?: Global["value"];
    name?: Global["name"];
    description?: Global["description"];
    localize?: Global["localize"];
    encrypt?: Global["encrypt"];
    updated_by?: Global["updated_by"] | null | undefined;
}

export interface LocaleRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    resource_property: string;
    updated_at: Date | null;
    updated_by: ResourceUUID;
}

export interface Locale extends LocaleRaw {
    _resource: "locale";
}

export interface LocaleInsert {
    uuid?: Locale["uuid"];
    resource?: Locale["resource"];
    resource_uuid?: Locale["resource_uuid"];
    resource_property?: Locale["resource_property"];
    locale: string;
    term: string;
}

export type LocaleUpdateData = {
    uuid: ResourceUUID;
    locale: string;
    /** null removes the translation */
    value: string | null;
};

/**
 * the translations of one term of a record. the term is the text in
 * the default locale exactly as it stands in the field (for a plain text field: the whole value)
 */
export type LocaleInitializeData = {
    /** null (or left out) for a term of the user interface, the kind the `localize` helper looks up */
    resource?: ResourceIdentifier | null;
    resource_uuid?: ResourceUUID | null;
    /** the field the term was found in */
    resource_property?: string | null;
    term: string;
    /** the term per locale, e.g. `{ en: "Breakfast" }` - the default locale is the term itself */
    translation: Record<string, string | null>;
};

export interface LocaleUpdate { }

export interface NavigationRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    code: string;
    type: "backend" | "frontend";
    name: string;
    title: string;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by?: string | null | null | undefined;
}

export interface Navigation extends NavigationRaw {
    _resource: "navigation";
    section: Section[];
}

export interface NavigationInsert {
    uuid?: Navigation["uuid"];
    type: Navigation["type"];
    code: Navigation["code"];
    name: Navigation["name"];
    title?: Navigation["title"];
    created_by?: Navigation["created_by"] | null | undefined;
}

export interface NavigationUpdate {
    uuid: Navigation["uuid"];
    type: Navigation["type"];
    code: Navigation["code"];
    name: Navigation["name"];
    title?: Navigation["title"];
    updated_by?: Navigation["updated_by"] | null | undefined;
    section?: SectionNavigationUpdate[] | null;
}

export interface NavigationInitialize {
    uuid?: Navigation["uuid"];
    code: Navigation["code"];
    type: Navigation["type"];
    name: Navigation["name"];
    title?: Navigation["title"];
    created_by: ResourceUUID;
    section: {
        title?: Section["title"];
        subdivided?: Section["subdivided"];
        item?: {
            uuid: ResourceUUID;
            resource: "page" | "post";
        }[] | null;
    }[];
}

/**
 * how `…/initialize` treats an item that exists: `sync` writes what the extension delivers on every call, `merge` keeps
 * what was changed in the backend - property by property, the backend offers the version of the extension instead
 */
export type InitializeMode = "sync" | "merge";

export interface InitializeOptions {
    /** defaults to `sync` */
    mode?: InitializeMode;
}

export interface ResourceInitializeRaw extends QueryResultRow {
    id: ID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    source: string;
    delivered: string | Record<string, unknown> | null;
    base: string | Record<string, unknown> | null;
    seen: string | Record<string, unknown> | null;
    created_at: Date;
    updated_at: Date | null;
}

/** what an extension delivered to an item it keeps in the mode `merge` - see `InitializeMode` */
export interface ResourceInitialize {
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    /** the code of the extension */
    source: string;
    /** per property: what the extension delivered last */
    delivered: Record<string, unknown>;
    /** per property: what the item held right after the extension wrote it - a property that differs was changed */
    base: Record<string, unknown>;
    /** per changed property: the delivered value seen or dismissed in the backend - a newer one is offered */
    seen: Record<string, unknown>;
}

/** a property of an item kept by an extension, as the backend shows it - see the helper `initializeState` */
export interface InitializeStateProperty {
    property: string;
    /** the term of the property, translated by the view */
    label: string;
    /** changed in the backend - the item holds something else than the extension wrote */
    changed: boolean;
    /** changed, and the extension delivers a version that was not seen yet */
    update: boolean;
    /** the delivered version as text, if it is a short one */
    preview: string | null;
}

/** a value of a property as it is compared in the backend - a short value as a whole, a longer one line by line */
export type InitializePresentation =
    | { type: "value"; text: string | null; translate?: boolean }
    | { type: "lines"; line: string[] };

/** a line of the comparison in one column - `removed` is only in the item, `added` only in the version of the extension */
export interface InitializeCompareLine {
    type: "same" | "removed" | "added" | "skip";
    text: string;
    /** "-", "+" or a space */
    sign: string;
    number_current: number | null;
    number_delivered: number | null;
    /** the number of unchanged lines a `skip` stands for */
    count?: number;
}

/** a cell of the comparison side by side - null where the other side has a line the item or the extension lacks */
export interface InitializeCompareCell {
    text: string;
    number: number;
    change: boolean;
}

export interface InitializeCompareRow {
    type: "same" | "change" | "skip";
    current: InitializeCompareCell | null;
    delivered: InitializeCompareCell | null;
    count?: number;
}

/** what the item holds now next to the version of the extension - listener `initialize/compare` */
export interface InitializeCompare {
    resource: ResourceIdentifier;
    uuid: ResourceUUID;
    property: string;
    label: string;
    source: string;
    /** the version of the extension was not seen yet */
    update: boolean;
    type: InitializePresentation["type"];
    /** a value: what the item holds and what the extension delivers */
    current: string | null;
    delivered: string | null;
    translate: boolean;
    /** lines: in one column (narrow screens) and side by side (wide ones) */
    unified: InitializeCompareLine[];
    split: InitializeCompareRow[];
    added: number;
    removed: number;
}

export interface InitializeState {
    resource: ResourceIdentifier;
    uuid: ResourceUUID;
    source: string;
    /** the changed properties */
    property: InitializeStateProperty[];
    /** how many of them have a newer version of the extension */
    update_count: number;
}

/**
 * what the mode `merge` of `…/initialize` needs to know of a resource. the item is compared as it is stored, not as
 * the extension delivers it - hubsome may store a value in another form (e.g. the content of the editor), so a
 * property counts as changed in the backend once it differs from what the item held right after the extension wrote it
 */
export interface InitializeAdapter {
    resource: ResourceIdentifier;
    /** the properties an extension may keep, in the order the backend lists them, each with its term */
    property: Record<string, string>;
    /** the stored properties of the item, from the cache - null if there is no such item */
    snapshot(uuid: ResourceUUID): Record<string, unknown> | null;
    /** the stored form of a delivered value, if it is known without writing it - else undefined */
    normalize?(property: string, value: unknown): unknown;
    /** writes these delivered values to the item */
    write(uuid: ResourceUUID, data: Record<string, unknown>, updatedBy: string): Promise<void>;
    /** who saved the item last */
    updatedBy(uuid: ResourceUUID): string | null;
    /**
     * how a value of a property is shown in the comparison of the backend - stored or delivered, it comes in either
     * form. undefined for the default (see `presentValue` of `compare.ts`)
     */
    present?(property: string, value: unknown): InitializePresentation | undefined;
}

export interface SectionRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    title: string | null;
    subdivided: boolean;
    position: number | null;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Section extends SectionRaw {
    _resource: "section";
    item: Site[] | null;
}

export interface SectionInsert {
    uuid?: Section["uuid"];
    title?: Section["title"];
    subdivided?: Section["subdivided"];
    position?: Section["position"];
    created_by?: Section["created_by"] | null | undefined;
}

export interface SectionUpdate {
    uuid: Section["uuid"];
    title?: Section["title"];
    subdivided?: Section["subdivided"];
    position?: Section["position"];
    updated_by?: Section["updated_by"] | null | undefined;
}

export interface SectionNavigationUpdate {
    uuid?: Section["uuid"];
    title?: Section["title"];
    subdivided?: Section["subdivided"];
    position?: Section["position"];
    created_by?: Section["created_by"];
    updated_by?: Section["updated_by"] | null | undefined;
    item?: {
        uuid: ResourceUUID;
        resource: "page" | "post";
    }[] | null;
}

/** a page or post of a section, in the order the section lists them */
export type SectionItem = { uuid: ResourceUUID; resource: "page" | "post" };

/** a section as `navigation/initialize` compares it - the order of the list is its position */
export type SectionDelivered = {
    title: string | null;
    subdivided: boolean;
    item: SectionItem[] | null;
};

export interface PaymentRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    payment_method_uuid: ResourceUUID;
    amount: number;
    config: string;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Payment extends Omit<PaymentRaw, "config"> {
    _resource: "payment";
    config: PaypalPaymentConfig;
    payment_method: PaymentMethod;
}

export interface PaymentInsert {
    uuid?: PaymentRaw["uuid"];
    payment_method_uuid: PaymentRaw["payment_method_uuid"];
    amount: PaymentRaw["amount"];
    config?: Payment["config"];
    created_by?: PaymentRaw["created_by"] | null | undefined;
}

export interface PaymentUpdate {
    uuid: Payment["uuid"];
    payment_method_uuid: Payment["payment_metod_uuid"];
    amount: Payment["amount"];
    config?: Payment["config"];
    updated_by?: Payment["updated_by"] | null | undefined;
}

export interface PaypalPaymentConfig {
    order_id: string | null;
    payer_id: string;
    payment_id: string;
}

interface PaymentMethodRawShared extends QueryResultRow {
    id: ID;
    uuid: UUID;
    code: string;
    name: string | null;
    /** the blocks of the editor, text only - its html is `description_html` */
    description: EditorContent[] | null;
    description_html?: string | null;
    /** the css and js its html needs - within a page of hubsome they come on their own */
    description_css?: string | null;
    description_js?: string | null;
    business_uuid: string | null;
    active: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface PaymentMethodInvoiceRaw extends PaymentMethodRawShared {
    type: "invoice";
    config: InvoicePaymentMethodConfig;
}

export interface PaymentMethodPaypalRaw extends PaymentMethodRawShared {
    type: "paypal";
    config: PaypalPaymentMethodConfig;
}

export interface PaymentMethodStripeRaw extends PaymentMethodRawShared {
    type: "stripe";
    config: StripePaymentMethodConfig;
}

export interface PaymentMethodPrepaymentRaw extends PaymentMethodRawShared {
    type: "pre_payment";
    config: null;
}

export interface PaymentMethodCashRaw extends PaymentMethodRawShared {
    type: "cash";
    config: null;
}

export type PaymentMethodRaw =
    | PaymentMethodInvoiceRaw
    | PaymentMethodPaypalRaw
    | PaymentMethodStripeRaw
    | PaymentMethodPrepaymentRaw
    | PaymentMethodCashRaw;

export type PaymentMethod<T = void> = (T extends void
    ? PaymentMethodRaw
    : T) & {
        _resource: "payment_method";
        business: Business | null;
    };

export interface PaymentMethodInsertShared {
    uuid?: PaymentMethod["uuid"];
    code: PaymentMethod["code"];
    name?: PaymentMethod["name"];
    description?: PaymentMethod["description"] | EditorContentWritten;
    business_uuid?: PaymentMethod["business_uuid"];
    active?: PaymentMethod["active"];
    created_by?: PaymentMethod["created_by"] | null | undefined;
}

export interface PaymentMethodInvoiceInsert extends PaymentMethodInsertShared {
    type: "invoice";
}

export interface PaymentMethodPaypalInsert extends PaymentMethodInsertShared {
    type: "paypal";
}

export interface PaymentMethodStripeInsert extends PaymentMethodInsertShared {
    type: "stripe";
}

export type PaymentMethodInsert =
    | PaymentMethodInvoiceInsert
    | PaymentMethodPaypalInsert
    | PaymentMethodStripeInsert;

export interface PaymentMethodUpdateShared {
    uuid: PaymentMethod["uuid"];
    code: PaymentMethod["code"];
    name?: PaymentMethod["name"];
    description?: PaymentMethod["description"] | EditorContentWritten;
    business_uuid?: PaymentMethod["business_uuid"];
    active?: PaymentMethod["active"];
    updated_by?: PaymentMethod["updated_by"] | null | undefined;
}

export interface PaymentMethodInvoiceUpdate extends PaymentMethodUpdateShared {
    type: "invoice";
    config: InvoicePaymentMethodConfig;
}

export interface PaymentMethodPaypalUpdate extends PaymentMethodUpdateShared {
    type: "paypal";
    config: PaypalPaymentMethodConfig;
}

export interface PaymentMethodStripeUpdate extends PaymentMethodUpdateShared {
    type: "stripe";
    config: StripePaymentMethodConfig;
}

export type PaymentMethodUpdate =
    | PaymentMethodInvoiceUpdate
    | PaymentMethodPaypalUpdate
    | PaymentMethodStripeUpdate;

export interface PaypalPaymentMethodConfig {
    client_id: string | null;
    client_secret: string | null;
    sandbox: boolean;
    /** the id of the webhook registered in the paypal developer dashboard - needed to verify the signature of its notifications */
    webhook_id: string | null;
    button: {
        layout: "vertical" | "horizontal";
        color: "gold" | "blue" | "silver" | "white" | "black";
        shape: "rect" | "pill";
        label: "paypal" | "checkout" | "buynow" | "pay" | "installment";
        tagline: boolean;
    };
}

export interface StripePaymentMethodConfig {
    /** pk_test_… or pk_live_… - public by design */
    publishable_key: string | null;
    /** sk_test_… or sk_live_… (or a restricted rk_…) - stored encrypted */
    secret_key: string | null;
    /** whsec_… - the signing secret of the webhook endpoint in the stripe dashboard, stored encrypted */
    webhook_secret: string | null;
    /** the currency of the payments, iso code in lower case - eur by default */
    currency: string;
}

export interface InvoicePaymentMethodConfig {
    payment_period: number;
    sconto: number;
    limit: number;
}

export type PolicyResource = "business" | "member" | "membership";

export interface PolicyRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    code: string;
    name: string;
    active: boolean;
    /** the resources whose entries are excluded instead of granted, see hook policy/verify */
    inverse: PolicyResource[] | null;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Policy extends PolicyRaw {
    _resource: "policy";
    item: {
        business: Business[];
        member: Member[];
        membership: Membership[];
    } | null;
}

export interface PolicyInsert {
    uuid?: Policy["uuid"];
    code: Policy["code"];
    name: Policy["name"];
    active?: Policy["active"];
    created_by?: Policy["created_by"] | null | undefined;
}

export interface PolicyUpdate {
    uuid: Policy["uuid"];
    code: Policy["code"];
    name: Policy["name"];
    active?: Policy["active"];
    updated_by?: Policy["updated_by"] | null | undefined;
    item?: {
        resource: PolicyResource;
        resource_uuid: ResourceUUID[];
        /** the entries are excluded instead of granted */
        inverse?: boolean;
    }[] | null;
}

export interface PromotionRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    title: string;
    /** the blocks of the editor */
    description: EditorContent[] | null;
    /** the html of the blocks, made when read */
    description_html?: string | null;
    /** the css and js its html needs - within a page of hubsome they come on their own */
    description_css?: string | null;
    description_js?: string | null;
    /** the blocks of the editor */
    disclaimer: EditorContent[] | null;
    /** the html of the blocks, made when read */
    disclaimer_html?: string | null;
    /** the css and js its html needs - within a page of hubsome they come on their own */
    disclaimer_css?: string | null;
    disclaimer_js?: string | null;
    start_at: Date | null;
    end_at: Date | null;
    published_at: string | Date | null;
    /** delivered outside the backend (theme context, member api, api keys, mcp) */
    published: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Promotion extends PromotionRaw {
    _resource: "promotion";
    article: Article[] | null;
    voucher: Voucher[] | null;
    field: Field[] | null;
}

export interface PromotionInsert {
    uuid?: Promotion["uuid"];
    title: Promotion["title"];
    description?: Promotion["description"] | EditorContentWritten;
    disclaimer?: Promotion["disclaimer"] | EditorContentWritten;
    start_at?: Promotion["start_at"];
    end_at?: Promotion["end_at"];
    published_at?: Promotion["published_at"];
    published?: Promotion["published"];
    created_by?: Promotion["created_by"] | null | undefined;
}

export interface PromotionUpdate {
    uuid: Promotion["uuid"];
    title: Promotion["title"];
    description?: Promotion["description"] | EditorContentWritten;
    disclaimer?: Promotion["disclaimer"] | EditorContentWritten;
    start_at?: Promotion["start_at"];
    end_at?: Promotion["end_at"];
    published_at?: Promotion["published_at"];
    published?: Promotion["published"];
    updated_by?: Promotion["updated_by"] | null | undefined;
    field?: ResourceFieldUpdate[] | null;
    article?: ResourceUUID[] | null;
    tag?: ResourceUUID[] | null;
}

export interface ResourceRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    code: string;
    name: string;
    description: string | null;
    template: ResourceTemplate;
    identifier: string | null;
    backend_component_hidden: boolean;
    backend_component_type: ComponentType | null;
    /** whether the changes of its items are kept as versions - on the template `shared` only */
    revision: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Resource extends ResourceRaw {
    _resource: "resource";
    field: Field[] | null;
}

export interface ResourceInsert {
    uuid?: Resource["uuid"];
    code: Resource["code"];
    name: Resource["name"];
    description?: Resource["description"];
    template: Resource["template"];
    identifier?: Resource["identifier"];
    backend_component_hidden?: Resource["backend_component_hidden"];
    backend_component_type?: Resource["backend_component_type"];
    revision?: Resource["revision"];
    /** what members may do with the items, as the extension declares it - `false` closes the resource to members on
     * purpose, see `MemberAccess`. kept in memory for this boot, not stored with the resource - an admin's rules (table
     * `member_access`) win over it */
    member_access_extension?: MemberAccess | false | null;
    created_by?: Resource["created_by"] | null | undefined;
    field?: FieldInsert[] | null;
}

export type FieldOnDelete = "cascade" | "nullify" | "restrict";

/** the member access rules an admin set for a resource, see database/member_access */
export interface MemberAccessRecord {
    id: number;
    uuid: ResourceUUID;
    resource: string;
    rule: MemberAccess | false;
    created_at: string;
    created_by: string;
    updated_at: string | null;
    updated_by: string | null;
}

/** who reads an item of a resource of hubsome - a member (or a resource on the member template), null for nobody signed in */
export type ResourceReader = {
    item: Record<string, unknown> & { uuid: ResourceUUID };
    resource: ResourceIdentifier;
} | null;

/**
 * whether an item of a resource of hubsome may be shown to a reader - exported as `isVisible` from
 * `database/<code>/shared.ts` by every resource of hubsome that is open for reading (frontend context, member api)
 */
export type ResourceVisibility = (item: Record<string, unknown>, reader: ResourceReader) => boolean;

/**
 * what a module of `scripts/database/<code>` may offer by convention - read by the code that handles every resource of
 * hubsome alike (member access, `shared/patch`), so no list in the code names them. a module offers what it has
 */
export interface DatabaseModule {
    /** the columns of the table of the resource */
    setup?: Pick<DatabaseTableDefinition, "column">;
    shared?: {
        /** which items a reader may see - the resource is open for reading */
        isVisible?: ResourceVisibility;
        /** member access rules (of an admin or an extension) may open the resource to members */
        memberAccessAllowed?: boolean;
        /** the links kept in `resource_has_resource` */
        extendableResources?: ExtendableResource[];
        /** everything else a module has - only the conventions above are checked */
        [name: string]: unknown;
    };
    data?: {
        /** the stored row of an item */
        get?: (uuid: ResourceUUID) => Promise<object | null>;
        [name: string]: unknown;
    };
    [name: string]: unknown;
}

/** the member a request of the member api is made for - the member of the token, or the one an api key acts for */
export type Me = {
    resource: string;
    uuid: string;
};

/** an action a member may take on the items of a resource */
export type MemberAccessAction = keyof APIConfigPermission;

/** a value a condition compares with - `{ me: true }` is the member the request is made for */
export type MemberAccessValue = { me: true } | string | number | boolean | null;

/**
 * a condition on an item, as data - declared by an extension (with the builders of `utility.memberAccess.builder`)
 * or set by an admin (table `member_access`), shown in the backend, evaluated by hubsome
 */
export type MemberAccessCondition =
    | boolean
    | { and: MemberAccessCondition[] }
    | { or: MemberAccessCondition[] }
    | { not: MemberAccessCondition }
    /** the rule of another action of the same resource */
    | { ref: MemberAccessAction }
    /** the member is in this policy */
    | { policy: string }
    /** the member is of this resource, e.g. "member" or a custom resource on the member template */
    | { me_resource: string }
    /** a field, followed along relation fields, equals the value */
    | { path: string[]; equals: MemberAccessValue }
    | { path: string[]; not_equals: MemberAccessValue }
    /** a list field (a relation to many) holds the value */
    | { path: string[]; contains: MemberAccessValue }
    /** the field is one of the values */
    | { path: string[]; in: MemberAccessValue[] }
    /** an item of another resource that the member may read points at this one through the path */
    | { referenced_by: { resource: string; path: string[] } };

/**
 * what a member may do with a field: read it, write it as an item is created, write it as an item is changed - e.g.
 * a field set once, when the item is created (`create: true, update: false`)
 */
export interface MemberAccessFieldRule {
    read?: boolean;
    create?: boolean;
    update?: boolean;
}

/** what members may do with the items of a resource - an action without a condition is closed */
export interface MemberAccess {
    read?: MemberAccessCondition;
    create?: MemberAccessCondition;
    update?: MemberAccessCondition;
    delete?: MemberAccessCondition;
    /** per field: whether a member reads and writes it - as `field_default` says, unless said otherwise */
    field?: Record<string, MemberAccessFieldRule>;
    /** for every field not named in `field` - all true when left out (writing a resource of hubsome: false) */
    field_default?: MemberAccessFieldRule;
}

/**
 * what extensions do when a member account is deleted - registered with `utility.member.onDelete`, cleared on every
 * boot. `member/delete` runs every `check` first, before anything is changed: one that throws (e.g.
 * `utility.status(409, "last_admin", "…")`) stops the delete. then it cancels the subscriptions of the account, runs
 * every `delete` - the extension removes what is the member's, things hubsome can not know about, such as items
 * shared with others - and only then removes the account. a `delete` that throws stops the delete as well, with what
 * the extensions before it removed already gone
 */
export type MemberDeleteTarget = {
    /** `member`, or the code of a resource on the member template */
    resource: ResourceIdentifier;
    uuid: ResourceUUID;
    /** who deletes it - the member themselves, an administrator of the theme, a user of the backend; null for the system */
    issuer: ResourceUUID | null;
    /** whether the member deletes their own account (`self`) or somebody else does (`other`) */
    by: "self" | "other";
    /** the language of the request, for a message of a `check` - null when not known */
    locale: string | null;
};

export type MemberDeleteHandler = {
    /** what the extension removes, in a few words - for logs and errors */
    description: string;
    /** may refuse the delete by throwing, before anything is changed - never changes anything itself */
    check?: (target: MemberDeleteTarget) => void | Promise<void>;
    /** removes what is the member's in the extension - runs after every check passed, before the account goes */
    delete: (target: MemberDeleteTarget) => void | Promise<void>;
};

/** a schedule job of an extension, run at set times - see `utility.scheduleJob.register` */
export interface ExtensionScheduleJob {
    /** lowercase letters, digits and -, unique within the extension */
    code: string;
    /** minute, hour, day of the month, month and weekday - e.g. `0 4 * * *` for every day at 4, or `@hourly` */
    cron: string;
    /** the time zone of the expression, the one of the instance (`APP_TIMEZONE`) by default */
    timezone?: string;
    /** what it does, in a few words - shown in the backend */
    description?: string;
    /** does the work - what it gives is ignored, an error it throws is logged and recorded */
    run: () => void | Promise<void>;
}

/** how a run of a schedule job ended */
export interface ScheduleJobRun {
    at: Date;
    /** in milliseconds - null when it is not known (the backup, whose run is the one of the plan) */
    duration: number | null;
    status: "success" | "error";
    error: string | null;
}

/** a schedule job of hubsome - see core/schedule_job/jobs.ts */
export type CoreScheduleJob = {
    /** lowercase letters, digits and - */
    code: string;
    cron: string;
    /** what it does, in english - translated in the backend */
    description: string;
    /** shown under Settings → System information - housekeeping nobody needs to look at is not */
    visible: boolean;
    /** whether it can be run by hand (hook `schedule_job/run`) */
    manual: boolean;
    /**
     * does the work - it takes care itself to run on one instance only (`runExclusive`). gives false when another
     * instance ran it, then this run is not recorded here. an error it throws is logged and recorded
     */
    run: () => Promise<boolean | void> | boolean | void;
    /**
     * for a schedule job that only checks whether its work is due (the backup): the times and the last run of the work
     * itself, instead of those of the check
     */
    plan?: {
        /** the page of the backend where its times are set, from the namespace of the backend on */
        link: string;
        getNext: () => Date | null;
        getLast: () => ScheduleJobRun | null;
    };
};

/** a schedule job, run at set times - one of hubsome (`core`) or one of an extension (`utility.scheduleJob.register`) */
export interface ScheduleJobStatus {
    source: "core" | "extension";
    /** the code of the extension - null for a schedule job of hubsome */
    extension: string | null;
    code: string;
    /** a schedule job of hubsome describes itself in english, translated in the backend */
    description: string | null;
    /** null when its times are set elsewhere - the backup runs by its plan (see `link`) */
    cron: string | null;
    timezone: string;
    /** null when nothing is due - e.g. the plan of the backups is off */
    next_at: Date | null;
    running: boolean;
    /** whether it can be run by hand (hook `schedule_job/run`) */
    manual: boolean;
    /** the page of the backend where its times are set, from the namespace of the backend on - null if they are fixed */
    link: string | null;
    /**
     * the last run on this instance since its start - null before the first one. with several instances a schedule job
     * runs on one of them. the backup gives the last one of its plan instead, of any instance
     */
    last: ScheduleJobRun | null;
}

/** `queued` waits for its lane, `paused` for somebody who has it go on - e.g. once the budget of the ai is raised */
export type BackgroundJobStatus = "queued" | "running" | "paused" | "done" | "failed" | "cancelled";

/** what a background job is told about itself while it runs */
export interface BackgroundJobContext<Input = any> {
    /** the uuid of the background job */
    uuid: ResourceUUID;
    input: Input;
    /** who started it - null for nobody, e.g. a schedule job */
    created_by: ResourceUUID | null;
    /** aborted once the background job is cancelled - hand it on to what takes long, e.g. `fetch` */
    signal: AbortSignal;
}

/** a background job of an extension, see `utility.backgroundJob.register` */
export interface ExtensionBackgroundJob<Input = any, Task = any> {
    /** lowercase letters, digits and -, unique within the extension */
    code: string;
    /** what it does, in a few words - shown in the backend */
    label: string;
    /** what tells this background job from another one - e.g. the language or the name of a file */
    detail?: (input: Input) => string | null;
    /**
     * the background jobs of a lane run one after the other, on one instance. by default those of an extension have one
     * of their own - `ai` is shared with the background jobs of hubsome that ask an ai, so that a slow model is not
     * asked for everything at once
     */
    lane?: string;
    /** whether it can be started without an input on the page of the background jobs */
    manual?: boolean;
    /** the component a user needs to start it there - only who manages the system may without one */
    component?: string;
    /** how often a task is tried before it counts as failed - 1 by default */
    attempts?: number;
    /**
     * false pauses a background job whose task was interrupted by a restart, for a task that may not run twice - e.g. one
     * that sends mails
     */
    resume?: boolean;
    /** the tasks, as values that can be stored as json - without it, the background job is a single task */
    tasks?: (input: Input) => Task[] | Promise<Task[]>;
    /**
     * does a single task - what it gives is stored as its result, an error it throws fails this task only. it may run again
     * after a restart that interrupted it
     */
    run: (task: Task, backgroundJob: BackgroundJobContext<Input>) => unknown;
    /** runs once every task ended */
    finish?: (backgroundJob: BackgroundJobContext<Input> & Pick<BackgroundJob, "total" | "done" | "failed">) => unknown;
}

/** a background job of hubsome - see core/background_job/jobs.ts */
export interface CoreBackgroundJob<Input = any, Task = any> extends ExtensionBackgroundJob<Input, Task> {
    lane: string;
    /**
     * brings the caches up to date with what the tasks wrote - now and then while it runs and at the end, instead of
     * after each task
     */
    flush?: (input: Input) => Promise<void>;
    /** shows no message when it is done - what it did shows on the page it was started on */
    silent?: boolean;
}

export interface BackgroundJobRaw extends QueryResultRow {
    uuid: ResourceUUID;
    extension: string | null;
    code: string;
    lane: string;
    label: string;
    detail: string | null;
    status: BackgroundJobStatus;
    input: any;
    total: number;
    done: number;
    failed: number;
    error: string | null;
    created_by: ResourceUUID | null;
    created_at: Date;
    started_at: Date | null;
    finished_at: Date | null;
    instance: string | null;
    lease_until: Date | null;
}

/** a background job, as it was started */
export interface BackgroundJob {
    uuid: ResourceUUID;
    /** the code of the extension - null for a background job of hubsome */
    extension: string | null;
    code: string;
    /** a background job of hubsome is named in english, translated in the backend */
    label: string;
    detail: string | null;
    status: BackgroundJobStatus;
    input: any;
    /** the number of tasks */
    total: number;
    /** the tasks that ended, the failed ones included */
    done: number;
    failed: number;
    /** why it is paused or failed as a whole */
    error: string | null;
    created_by: ResourceUUID | null;
    created_at: Date;
    started_at: Date | null;
    finished_at: Date | null;
    /** false while no extension registers it (e.g. of another theme) - it waits until one does */
    registered: boolean;
}

/** a background job as the pages of the backend get it, in the language of the user */
export interface BackgroundJobView extends Pick<BackgroundJob, "uuid" | "extension" | "code" | "label" | "detail" | "status" | "total" | "done" | "failed" | "error"> {
    /** without a message when it is done */
    silent: boolean;
}

/** a background job with what its tasks gave */
export interface BackgroundJobDetail extends BackgroundJob {
    /** the errors of the first tasks that failed */
    task_error: string[];
    /** what the tasks gave, without those that gave nothing */
    result: any[];
}

export interface BackgroundJobFilter {
    /** null for the background jobs of hubsome */
    extension?: string | null;
    code?: string;
    created_by?: ResourceUUID;
    status?: BackgroundJobStatus[];
    /** 50 by default, the newest first */
    limit?: number;
}

export type MemberExportHandler = {
    /** what the extension adds, in a few words */
    description: string;
    /** the data of the member in the extension - null for nothing */
    export: (target: Pick<MemberDeleteTarget, "resource" | "uuid">) => unknown | Promise<unknown>;
};

/** what `member/export` gives - everything the instance keeps of a member */
export interface MemberExport {
    meta: { created_at: Date; name: string | null; url: string | null; resource: ResourceIdentifier; uuid: ResourceUUID };
    /** the account with its custom fields, without its password */
    account: Record<string, unknown>;
    /** the addresses of the images of the account */
    image: string[];
    /** the orders with their items as they were bought, payments and invoices */
    order: Record<string, unknown>[];
    subscription: Record<string, unknown>[];
    voucher_redemption: Record<string, unknown>[];
    /** what the member created, by the code of the custom resource */
    created: Record<string, Record<string, unknown>[]>;
    /** the ways to sign in, without their secrets */
    signin: {
        passkey: Record<string, unknown>[];
        two_factor: Record<string, unknown>[];
        device: Record<string, unknown>[];
    };
    /** the history of the account */
    event: Record<string, unknown>[];
    /** by the code of the extension */
    extension: Record<string, unknown>;
}

export interface ResourceUpdate {
    uuid: Resource["uuid"];
    code: Resource["code"];
    name: Resource["name"];
    description?: Resource["description"];
    template: Resource["template"];
    identifier?: Resource["identifier"];
    backend_component_hidden?: Resource["backend_component_hidden"];
    backend_component_type?: Resource["backend_component_type"];
    /** left out or null: as it is */
    revision?: Resource["revision"] | null;
    updated_by?: Resource["updated_by"] | null | undefined;
}

export interface RoleRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    code: string;
    name: string;
    description: string;
    default: boolean;
    /** an administrator role may do everything in the backend - its components do not restrict it */
    administrator: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Role extends RoleRaw {
    _resource: "role";
    user: User[];
    component: Component[];
}

export interface RoleInsert {
    uuid?: Role["uuid"];
    code: Role["code"];
    name: Role["name"];
    administrator?: Role["administrator"] | null;
    created_by?: Role["created_by"] | null | undefined;
}

export interface RoleUpdate {
    uuid: Role["uuid"];
    code: Role["code"];
    name: Role["name"];
    /** null or left out: kept as it is */
    administrator?: Role["administrator"] | null;
    updated_by?: Role["updated_by"] | null | undefined;
    component?: ResourceUUID[] | null;
    /**
     * what the role may do with the resources of a component, by the uuid of the component - null: everything. a
     * component left out keeps what the role has, everything if it is new to the role
     */
    permission?: Record<ResourceUUID, APIConfigPermission | null> | null;
}

export interface ComponentRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    /**
     * `site`: a page of the navigation, `group`: a group of the navigation, `setting`: an entry of the overview of
     * the settings, not shown in the navigation
     */
    kind: "site" | "group" | "setting";
    type: ComponentType | null;
    code: string;
    name: string;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Component extends ComponentRaw {
    _resource: "component";
    /**
     * only on the components of a role: what the role may do with the resources of the component - null: everything.
     * kept with the link between the role and the component
     */
    permission?: APIConfigPermission | null;
}

export interface ComponentInsert {
    uuid?: Component["uuid"];
    code: Component["code"];
    name: Component["name"];
    kind: Component["kind"];
    type: Component["type"];
    created_by?: Component["created_by"] | null | undefined;
}

/**
 * how a script gets into the page: loaded from an address (`source`), written inline (`js`) or as the markup
 * given (`html`)
 */
export type ScriptType = "source" | "js" | "html";

/**
 * where a script is written into the page: into the head (`inject.header`) or at the end of the body
 * (`inject.footer`)
 */
export type ScriptPosition = "head" | "body";

export interface ScriptRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    name: string;
    code: string;
    description: string | null;
    /** null on a script stored before the variants existed - see `getType` of the script */
    type: ScriptType | null;
    source: string | null;
    defer: boolean;
    async: boolean;
    js: string | null;
    html: string | null;
    /** null on a script stored before the position existed - it is written at the end of the body */
    position: ScriptPosition | null;
    active: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Script extends ScriptRaw {
    _resource: "script";
    type: ScriptType;
    position: ScriptPosition;
    cookie: Cookie[];
    page: Page[];
}

export interface ScriptInsert {
    uuid?: Script["uuid"];
    name: Script["name"];
    code: Script["code"];
    description?: Script["description"];
    type?: Script["type"] | null;
    source?: Script["source"];
    defer?: Script["defer"];
    async?: Script["async"];
    js?: Script["js"];
    html?: Script["html"];
    position?: Script["position"] | null;
    active?: Script["active"];
    created_by?: Script["created_by"] | null | undefined;
}

export interface ScriptUpdate {
    uuid: Script["uuid"];
    name: Script["name"];
    code: Script["code"];
    description?: Script["description"];
    type?: Script["type"] | null;
    source?: Script["source"];
    defer?: Script["defer"];
    async?: Script["async"];
    js?: Script["js"];
    html?: Script["html"];
    position?: Script["position"] | null;
    active?: Script["active"];
    updated_by?: Script["updated_by"] | null | undefined;
    page?: ResourceUUID[] | null;
    cookie?: ResourceUUID[] | null;
}

export interface SharedTemplateRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    slug: Slug | null;
    page_uuid: ResourceUUID | null;
    sitemap_exclude: boolean;
    /** delivered outside the backend (theme context, member api, api keys, mcp) */
    published: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: ResourceUUID | null;
}

export interface SharedTemplate<T = void> extends SharedTemplateRaw {
    _resource: ResourceTemplate;
    _resource_alias?: string | undefined;
    field?: Field[] | null;
    field_data?: T | Record<string,any>;
    [key: string]: any;
}

export interface SharedTemplateInsert {
    uuid?: SharedTemplate["uuid"];
    slug?: SharedTemplate["slug"];
    page_uuid?: SharedTemplate["page_uuid"];
    sitemap_exclude?: SharedTemplate["sitemap_exclude"];
    published?: SharedTemplate["published"];
    created_by?: SharedTemplate["created_by"] | null | undefined;
    [x: string]: any;
}

export interface SharedTemplateUpdate {
    uuid: SharedTemplate["uuid"];
    slug?: SharedTemplate["slug"];
    page_uuid?: SharedTemplate["page_uuid"];
    sitemap_exclude?: SharedTemplate["sitemap_exclude"];
    published?: SharedTemplate["published"];
    updated_by?: ResourceUUID | null | undefined;
    [x: string]: any;
}

export interface TagRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    slug: Slug | null;
    name: string;
    /** the blocks of the editor */
    description: EditorContent[] | null;
    /** the html of the blocks, made when read */
    description_html?: string | null;
    /** the css and js its html needs - within a page of hubsome they come on their own */
    description_css?: string | null;
    description_js?: string | null;
    internal: boolean;
    /** delivered outside the backend (theme context, member api, api keys, mcp) */
    published: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Tag extends TagRaw {
    _resource: "tag";
}

export interface TagInsert {
    uuid?: Tag["uuid"];
    name: Tag["name"];
    slug?: Tag["slug"];
    description?: Tag["description"];
    internal?: Tag["internal"];
    published?: Tag["published"];
    created_by?: Tag["created_by"] | null | undefined;
}

export interface TagUpdate {
    uuid: Tag["uuid"];
    name: Tag["name"];
    slug?: Tag["slug"];
    description?: Tag["description"];
    internal?: Tag["internal"];
    published?: Tag["published"];
    updated_by?: Tag["updated_by"] | null | undefined;
}

export interface TaxRateRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    name: string;
    rate: number;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface TaxRate extends TaxRateRaw {
    _resource: "tax_rate";
}

export interface TaxRateInsert {
    uuid?: TaxRate["uuid"];
    name: TaxRate["name"];
    rate: TaxRate["rate"];
    created_by?: TaxRate["created_by"] | null | undefined;
}

export interface TaxRateUpdate {
    uuid: TaxRate["uuid"];
    name: TaxRate["name"];
    rate: TaxRate["rate"];
    updated_by?: TaxRate["updated_by"] | null | undefined;
}

export interface UnitRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    /** what the unit measures, free text - hubsome brings `Weight`, `Quantity` and `Volume` (`Gewicht`, `Menge` and
     * `Volumen` in a database from before) */
    type: string;
    name: string;
    symbol: string;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Unit extends UnitRaw {
    _resource: "unit";
}

export interface UnitInsert {
    uuid?: Unit["uuid"];
    name: Unit["name"];
    type: Unit["type"];
    symbol: Unit["symbol"];
    created_by?: Unit["created_by"] | null | undefined;
}

export interface UnitUpdate {
    uuid: Unit["uuid"];
    name: Unit["name"];
    type: Unit["type"];
    symbol: Unit["symbol"];
    updated_by?: Unit["updated_by"] | null | undefined;
}

export interface CurrencyRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    name: string;
    iso_code: string;
    symbol: string;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: ResourceUUID | null;
}

export interface Currency extends CurrencyRaw {
    _resource: "currency";
}

export interface CurrencyInsert {
    uuid?: Currency["uuid"];
    name: Currency["name"];
    /** three letters after ISO 4217, stored in lower case (e. g. `eur`) */
    iso_code: Currency["iso_code"];
    symbol: Currency["symbol"];
    created_by?: ResourceUUID | null | undefined;
}

export interface CurrencyUpdate {
    uuid: Currency["uuid"];
    name: Currency["name"];
    /** three letters after ISO 4217, stored in lower case (e. g. `eur`) */
    iso_code: Currency["iso_code"];
    symbol: Currency["symbol"];
    updated_by?: Currency["updated_by"] | null | undefined;
}

export interface GenderRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    code: string;
    name: string;
    salutation_formal: string;
    salutation_informal: string;
    created_by: ResourceIdentifier;
}

export interface Gender extends GenderRaw {
    _resource: "gender";
}

export interface GenderInsert {
    uuid?: Gender["uuid"];
    name: Gender["name"];
    salutation_formal: Gender["salutation_formal"];
    salutation_informal: Gender["salutation_informal"];
    code: Gender["code"];
    created_by?: ResourceIdentifier | null | undefined;
}

export interface ShareRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    name: string;
    /** `file` shares a directory tree, any other resource is rendered by the theme */
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    message: string | null;
    token_uuid: ResourceUUID;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
    expires_at: string | Date | null;
}

export interface Share extends ShareRaw {
    _resource: "share";
}

/** a share as the share hooks hand it out - with the token that opens it and the public link */
export interface ShareLink extends ShareRaw {
    _resource: "share";
    /** the secret part of the link */
    token: string;
    url: string;
}

export interface ShareInsert {
    uuid?: Share["uuid"];
    name?: Share["name"];
    resource: Share["resource"];
    resource_uuid: Share["resource_uuid"];
    message?: Share["message"];
    token_uuid: Share["token_uuid"];
    created_by?: Share["created_by"] | null | undefined;
    expires_at?: Date | null;
}

/**
 * the events hubsome records on its own when the matching hook is called
 */
export type EventTypeCore =
    | "create"
    | "update"
    | "delete"
    | "signin"
    | "signup"
    | "share/create"
    | "share/update"
    | "share/delete"
    | "media/create"
    | "media/delete"
    | "token/create"
    | "token/delete"
    | "two_factor/enable"
    | "two_factor/disable";

/**
 * who an event type belongs to: `core` for the ones of hubsome (`EventTypeCore`), otherwise the code
 * of the extension that recorded it. the type of an event is only unique together with its source,
 * so two extensions may both record a `lock` without getting into each others way
 */
export type EventSource = "core" | (string & {});

/**
 * the http methods a webhook can be sent with, stored in lower case - a get carries the event in its
 * query
 */
export type WebhookMethod = "post" | "put" | "patch" | "delete" | "get";

/**
 * an address that is sent the events of hubsome it subscribed to
 */
export interface WebhookRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    name: string;
    description: string | null;
    /** where the events are sent to */
    url: string;
    /** how the events are sent, in lower case - post unless set otherwise */
    method: WebhookMethod;
    /** the key every delivery is signed with (HMAC-SHA256) */
    secret: string;
    /** the keys of the events it subscribed to, e.g. `page.update`, `page.*` or `*` */
    event: string[];
    active: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: ResourceUUID | null;
}

/** a webhook as the core cache holds it - without its secret */
export interface Webhook extends Omit<WebhookRaw, "secret"> {
    /** the first and the last characters of the secret, to tell them apart */
    secret_hint: string | null;
    _resource: "webhook";
}

export interface WebhookInsert {
    uuid?: Webhook["uuid"];
    name: Webhook["name"];
    description?: Webhook["description"];
    url: Webhook["url"];
    method?: Webhook["method"];
    event?: Webhook["event"];
    active?: Webhook["active"];
    created_by?: Webhook["created_by"] | null;
}

export interface WebhookUpdate {
    uuid: Webhook["uuid"];
    name: Webhook["name"];
    description: Webhook["description"];
    url: Webhook["url"];
    method: Webhook["method"];
    event: Webhook["event"];
    active: Webhook["active"];
    updated_by?: Webhook["updated_by"];
}

/** a delivery of an event to a webhook and how it went */
export interface WebhookDeliveryRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    webhook_uuid: ResourceUUID;
    /** null for a test delivery */
    event_uuid: ResourceUUID | null;
    /** the key of the event, e.g. `page.update` */
    event: string;
    success: boolean;
    /** the http status of the last attempt, null without a response */
    status: number | null;
    error: string | null;
    attempt: number;
    /** the milliseconds the last attempt took */
    duration: number | null;
    created_at: Date;
}

export interface WebhookDelivery extends WebhookDeliveryRaw {
    _resource: "webhook_delivery";
}

export interface WebhookDeliveryInsert {
    uuid?: WebhookDeliveryRaw["uuid"];
    webhook_uuid: WebhookDeliveryRaw["webhook_uuid"];
    event_uuid?: WebhookDeliveryRaw["event_uuid"];
    event: WebhookDeliveryRaw["event"];
    success: WebhookDeliveryRaw["success"];
    status?: WebhookDeliveryRaw["status"];
    error?: WebhookDeliveryRaw["error"];
    attempt: WebhookDeliveryRaw["attempt"];
    duration?: WebhookDeliveryRaw["duration"];
}

/** an event of the catalog the webhooks can subscribe to */
export interface WebhookEventCatalogItem {
    resource: ResourceIdentifier;
    /** the name of the resource, as the backend shows it */
    label: string;
    event: {
        /** e.g. `page.update` */
        key: string;
        /** e.g. `update` */
        action: string;
        label: string;
    }[];
}

export interface EventRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    /** the resource the event happened to */
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    event: EventTypeCore | (string & {});
    source: EventSource;
    /** metadata of the event, e.g. the fields an `update` changed - extensions may add their own */
    data: Record<string, any> | null;
    created_at: Date;
    /** whoever triggered the event, null if unknown (e.g. a system task) */
    created_by: ResourceUUID | null;
    /** the kind of resource `created_by` belongs to - see IssuerResource */
    created_by_resource?: IssuerResource | null;
}

export interface Event extends EventRaw {
    _resource: "event";
}

export interface EventInsert {
    uuid?: Event["uuid"];
    resource: Event["resource"];
    resource_uuid: Event["resource_uuid"];
    event: Event["event"];
    /** defaults to `core` */
    source?: Event["source"];
    data?: Event["data"];
    created_by?: Event["created_by"];
}

export interface EventUpdate {
    event?: Event["event"];
    /** replaces the data of the event as a whole */
    data?: Event["data"];
}

export interface EventFilter {
    source?: Event["source"];
    event?: Event["event"] | Event["event"][];
    /** the newest ones first, at most this many */
    limit?: number;
}

/**
 * handed to the hooks that record an event on their own (`shared/*`, `share/*`, `file/media/*`)
 *
 * - `false` records nothing, e.g. for a write that is part of another one already recorded
 * - an object adjusts the event hubsome records: `data` is merged into the one of hubsome, `event`
 *   replaces its type - which then belongs to the extension named in `source`
 */
export type EventOption =
    | false
    | {
          /** who triggered the event - defaults to `created_by` / `updated_by` of the dataset, if there is one */
          created_by?: ResourceUUID | null;
          /** replaces the type of the event hubsome would record - requires `source` */
          event?: string;
          /** the extension the replaced type belongs to */
          source?: string;
          /** merged into the data hubsome records - an `update` without any changed field is only recorded with it */
          data?: Record<string, any>;
      };

/** the options of a hook that records an event */
export interface EventHookOptions {
    event?: EventOption;
    /** writes as the system in a listener that runs under the member access rules (`member_access.enforce` of its
     * extension) - recorded in the event as `data.as` */
    as?: "system";
}

/**
 * what an `update` changed, per property: the value before and after, normalized (a linked resource
 * by its uuid, a date as iso string). a sensitive value (e.g. a password) is replaced by `"[redacted]"`,
 * a very long one by `{ truncated: true, length }`. `from` is null as well if the state before is unknown
 */
export type EventChange = Record<string, { from: unknown; to: unknown }>;

/**
 * what kind of resource created or changed a record (or triggered an event) - stored next to its
 * identifier in the column `created_by_resource` / `updated_by_resource`
 * - user: a user of the backend
 * - member: a member of the frontend
 * - the code of a custom resource built on the member template (e.g. "customer"), whose records sign in
 *   to the frontend like members do - the table the identifier is found in
 * - extension: an extension, named by its code or uuid
 * - api: an api access
 * - system: hubsome itself, named by a fixed identifier (e.g. "setup")
 */
export type IssuerResource = "user" | "member" | "extension" | "api" | "system" | (string & {});

/**
 * who created or changed a record - `resource` is null where it could not be determined
 * (e.g. an issuer that was deleted before the column existed)
 */
export interface Issuer {
    resource: IssuerResource | null;
    uuid: string;
}

/**
 * the context the hooks of one listener or api request run within - see `event/run`
 */
export interface EventContext {
    /** who the recorded events act for, unless a hook names somebody else */
    created_by?: ResourceUUID | null;
    /** records no event at all */
    disabled?: boolean;
    /** a listener under the member access rules wrote as the system - recorded in the data of the event */
    as?: "system";
    /** the time zone of the browser a listener was called from - a date of a form that names none is in it */
    timezone?: string | null;
}

export interface GuestRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    gender_uuid?: ResourceUUID;
    first_name?: string;
    last_name?: string;
    email?: string;
    session_id: SessionId;
    data: Record<string,any> | null;
    created_at: Date;
    created_by: "core";
    updated_at: Date | null;
    updated_by: "core" | null;
}

export interface Guest extends GuestRaw {
    _resource: "guest";
}

export interface GuestInsert {
    uuid?: GuestRaw["uuid"];
    gender_uuid?: GuestRaw["gender_uuid"];
    first_name?: GuestRaw["first_name"];
    last_name?: GuestRaw["last_name"];
    email?: GuestRaw["email"];
    data?: Guest["data"];
    session_id: GuestRaw["session_id"];
}

export interface GuestUpdate {
    uuid: GuestRaw["uuid"];
    gender_uuid?: GuestRaw["gender_uuid"];
    first_name?: GuestRaw["first_name"];
    last_name?: GuestRaw["last_name"];
    email?: GuestRaw["email"];
    config?: Guest["config"];
    session_id: GuestRaw["session_id"];
    updated_by: GuestRaw["updated_by"];
}

export interface CartTotal {
    amount: number;
    /** what is paid - after the discount of the voucher, if there is one */
    net: {
        price_sales: number;
        price_cost: number;
        marge: number;
    };
    gross: {
        price_sales: number;
    };
    /** before the discount of the voucher - the same as `net` and `gross` without one */
    subtotal: {
        net: { price_sales: number };
        gross: { price_sales: number };
    };
    /** what the voucher takes off, `null` without a voucher that applies */
    discount: CartDiscount | null;
}

/** an amount a voucher takes off - net, and gross as the buyer sees it */
export interface CartDiscount {
    net: number;
    gross: number;
}

/** the voucher of a cart, as a theme reads it - without what only the backend needs */
export interface CartVoucher {
    uuid: ResourceUUID;
    code: string;
    type: VoucherType | string;
    value: number;
    duration: VoucherDuration;
}

/**
 * the state of a subscription, the same for every provider:
 * - `pending`: created, not yet approved or paid at the provider
 * - `active`: running and paid up to `paid_until`
 * - `cancelled`: ends at `paid_until` - usable until then, no further payments
 * - `suspended`: a payment failed, the provider retries or gives up
 * - `expired`: ended
 */
export type SubscriptionStatus = "pending" | "active" | "cancelled" | "suspended" | "expired";

export interface SubscriptionRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    payment_method_uuid: ResourceUUID;
    article_uuid: ResourceUUID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    external_id: string | null;
    status: SubscriptionStatus;
    paid_until: Date | null;
    config: SubscriptionConfig | null;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

/** what a provider needs to know about a subscription again */
export interface SubscriptionConfig {
    /** the plan (paypal) or price (stripe) it was created with */
    plan_id?: string | null;
    /** the customer at the provider (stripe) */
    customer_id?: string | null;
    /** the checkout it was started with (stripe) */
    checkout_id?: string | null;
    [key: string]: unknown;
}

export interface Subscription extends SubscriptionRaw {
    payment_method: Pick<PaymentMethodRaw, "uuid" | "code" | "name" | "type"> | null;
    article: Pick<ArticleRaw, "uuid" | "name"> | null;
    _resource: "subscription";
}

export interface SubscriptionInsert {
    uuid?: Subscription["uuid"];
    payment_method_uuid: Subscription["payment_method_uuid"];
    article_uuid: Subscription["article_uuid"];
    resource: Subscription["resource"];
    resource_uuid: Subscription["resource_uuid"];
    external_id?: Subscription["external_id"];
    status?: Subscription["status"];
    paid_until?: Subscription["paid_until"] | string;
    config?: Subscription["config"];
    created_by?: ResourceIdentifier | null | undefined;
}

export interface SubscriptionUpdate {
    uuid: Subscription["uuid"];
    external_id?: Subscription["external_id"];
    status?: Subscription["status"];
    paid_until?: Subscription["paid_until"] | string;
    config?: Subscription["config"];
    updated_by?: ResourceIdentifier | null | undefined;
}

export interface SubscriptionPlanRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    payment_method_uuid: ResourceUUID;
    article_uuid: ResourceUUID;
    external_id: string;
    product_id: string | null;
    price: number;
    currency: string;
    interval_unit: SubscriptionInterval;
    interval_count: number;
    account: string | null;
    created_at: Date;
    created_by: ResourceUUID;
}

export type SubscriptionInterval = "day" | "week" | "month" | "year";

export interface SubscriptionPlan extends SubscriptionPlanRaw {
    _resource: "subscription_plan";
}

export interface SubscriptionPlanInsert {
    uuid?: SubscriptionPlan["uuid"];
    payment_method_uuid: SubscriptionPlan["payment_method_uuid"];
    article_uuid: SubscriptionPlan["article_uuid"];
    external_id: SubscriptionPlan["external_id"];
    product_id?: SubscriptionPlan["product_id"];
    price: SubscriptionPlan["price"];
    currency: SubscriptionPlan["currency"];
    interval_unit: SubscriptionPlan["interval_unit"];
    interval_count: SubscriptionPlan["interval_count"];
    account?: SubscriptionPlan["account"];
    created_by?: ResourceIdentifier | null | undefined;
}

export interface CartRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    identifier: string;
    /** the voucher entered for the cart (`cart/set-voucher`) - checked again whenever the cart is read */
    voucher_uuid: ResourceUUID | null;
    created_at: Date;
    updated_at: Date | null;
}

export interface Cart extends CartRaw {
    issuer: SessionIssuerResourceFrontend;
    total: CartTotal;
    currency: Currency;
    article: CartArticle[] | null;
    /** the voucher that applies to the cart - `null` without one, or while it can not be redeemed (`voucher_error`) */
    voucher: CartVoucher | null;
    /** why the voucher of the cart does not apply (anymore), e.g. `voucher_expired` - `null` otherwise */
    voucher_error: string | null;
    _resource: "cart";
}

export interface CartInsert {
    uuid?: Cart["uuid"];
    identifier?: Cart["identifier"] | undefined;
    resource: Cart["resource"];
    resource_uuid: Cart["resource_uuid"];
}

export interface ResourceHasResourceRaw extends QueryResultRow {
    id: ID;
    code: string;
    source_resource_uuid: ResourceUUID;
    source_resource: ResourceIdentifier;
    target_resource_uuid: ResourceUUID;
    target_resource: ResourceIdentifier;
    config?: string;
}

export interface ResourceHasResource
    extends Omit<ResourceHasResourceRaw, "config"> {
    config?: Record<string, any>;
}

export interface ResourceHasResourceInsert {
    code: ResourceHasResource["code"];
}

/**
 * what a voucher takes off:
 * - `percentage`: `value` percent of the price
 * - `fixed`: `value` in the currency of the price
 * - `free`: the whole price, `value` is ignored
 */
export type VoucherType = "percentage" | "fixed" | "free";

/** whether the discount of a voucher applies once or to every recurring payment (e.g. of a subscription) */
export type VoucherDuration = "once" | "forever";


export interface VoucherRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    code: string;
    type: VoucherType | string;
    value: number;
    description: string | null;
    active: boolean;
    /** how often the voucher may be redeemed in total - null means without limit */
    usage_limit: number | null;
    duration: VoucherDuration;
    start_at: string | Date;
    end_at: string | Date;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Voucher extends VoucherRaw {
    _resource: "voucher";
    /** the articles the voucher applies to (linked through resource_has_resource) - null means every article */
    article: Article[] | null;
    /** how often it was redeemed, by everybody */
    usage_count?: number;
    /** the latest redemptions, the newest first */
    redemption?: { resource: string; resource_uuid: ResourceUUID; order_uuid: ResourceUUID | null; created_at: Date }[];
}

export interface VoucherInsert {
    uuid?: Voucher["uuid"];
    code: Voucher["code"];
    type: Voucher["type"];
    value: Voucher["value"];
    description?: Voucher["description"];
    active?: Voucher["active"];
    usage_limit?: Voucher["usage_limit"];
    duration?: Voucher["duration"];
    /** the uuids of the articles it applies to - empty or null for every article, left out to keep them */
    article?: ResourceUUID[] | null;
    start_at?: Voucher["start_at"];
    end_at?: Voucher["end_at"];
    created_by?: ResourceIdentifier | null | undefined;
}

export interface VoucherUpdate {
    uuid: Voucher["uuid"];
    code?: Voucher["code"];
    type?: Voucher["type"];
    value?: Voucher["value"];
    description?: Voucher["description"];
    active?: Voucher["active"];
    usage_limit?: Voucher["usage_limit"];
    duration?: Voucher["duration"];
    /** the uuids of the articles it applies to - empty or null for every article, left out to keep them */
    article?: ResourceUUID[] | null;
    start_at?: Voucher["start_at"] | null;
    end_at?: Voucher["end_at"] | null;
    updated_by?: ResourceIdentifier | null | undefined;
}

/** one redemption of a voucher by an owner (a member, a guest …), e.g. in a signup or an order */
export interface VoucherRedemptionRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    voucher_uuid: ResourceUUID;
    resource: string;
    resource_uuid: ResourceUUID;
    order_uuid: ResourceUUID | null;
    created_at: Date;
    created_by: ResourceUUID;
}

export interface VoucherRedemption extends VoucherRedemptionRaw {
    _resource: "voucher_redemption";
}

export interface VoucherRedemptionInsert {
    voucher_uuid: ResourceUUID;
    resource: string;
    resource_uuid: ResourceUUID;
    order_uuid?: ResourceUUID | null;
    created_by?: ResourceIdentifier | null | undefined;
}

/** the voucher behind a code, with what it is still good for - see `voucher/validate` */
export interface VoucherValidation {
    voucher: Voucher;
    /** redemptions so far, of everybody */
    usage_count: number;
    /** redemptions left, null without a limit */
    usage_left: number | null;
}

/** a line of a cart as `cart/set-article` takes it: the article and what is set for it - a value that is 0 or empty is ignored */
export interface CartLine {
    uuid: ResourceUUID;
    /** the units of the line, 1 by default */
    amount?: number;
    comment?: string;
    /** another net price of a unit than the one of the article */
    price_sales?: number;
}

export interface CartArticleExtendingData {
    amount: number;
    comment: string;
    /** what the voucher of the cart takes off the line, `null` if it does not apply to it */
    discount: CartDiscount | null;
    /** the line for all its units, before the discount */
    total: {
        net: {
            price_sales: number;
            price_cost: number;
            marge: number;
        };
        gross: {
            price_sales: number;
        };
    };
    snapshot: OrderArticleSnapshot;
}

export type CartArticle = Article & CartArticleExtendingData;

/** a line of an order - its `snapshot` holds what was ordered, the rest is the article as it is now */
export type OrderArticle = CartArticle & {
    /** the article was deleted since - the line then only has its `uuid` and its `snapshot` */
    deleted?: boolean;
};

export interface ExtensionRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    code: string;
    name: ExtensionConfig["information"]["name"];
    version: ExtensionConfig["information"]["version"];
    author: ExtensionConfig["information"]["author"];
    data: Record<string, any> | null;
    config: ExtensionConfig;
    active: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Extension extends ExtensionRaw {
    _resource: "extension";
}

export interface ExtensionInsert {
    uuid?: Extension["uuid"];
    code: Extension["code"];
    name: Extension["name"];
    version: Extension["version"];
    author?: Extension["author"] | null;
    config: Extension["config"];
    data?: Extension["data"];
    active: Extension["active"];
    created_by?: Extension["created_by"] | null | undefined;
}

export interface TemplateRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    type: "view" | "layout" | "partial";
    kind: "document" | "email" | "site" | "shared";
    code:
    | "signin"
    | "signup"
    | "password_reset"
    | "invoice"
    | "member_welcome"
    | "member_activated"
    | "member_signup_notice"
    | "order_created"
    | "order_updated"
    | "order_cancelled"
    | string;
    name: string;
    content: EditorContent[];
    parent: Template[] | null;
    inline_css: boolean;
    default: boolean;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}

export interface Template extends TemplateRaw {
    html: string | null;
    css: string | null;
    js: string | null;
    css_minified: string | null;
    js_minified: string | null;
    /** the css and js of the content alone, without those of its cards - for the website only */
    _inject: EditorContentAsset;
    _resource: "template";
}

export interface TemplateInsert {
    uuid?: Template["uuid"];
    type: Template["type"];
    kind: Template["kind"];
    code: Template["code"];
    name?: Template["name"];
    content?: Template["content"];
    inline_css?: Template["inline_css"];
    default?: Template["default"];
    created_by?: Template["created_by"] | null | undefined;
}

export interface TemplateUpdate {
    uuid: Template["uuid"];
    type: Template["type"];
    kind: Template["kind"];
    code: Template["code"];
    name?: Template["name"];
    content?: Template["content"];
    inline_css?: Template["inline_css"];
    default?: Template["default"];
    updated_by?: Template["updated_by"] | null | undefined;
}

export type HTTPRequest<
  P = ParamsDictionary,
  ResBody = any,
  ReqBody = any,
  ReqQuery = Query,
  Locals extends Record<string, any> = Record<string, any>
> = Request<P, ResBody, ReqBody, ReqQuery, Locals>;

interface ResLocals extends SessionCache {
    session: SessionData;
    /** a timestamp of when the first processing of a request started (mainly used for API requests) */
    execution_start?: number;
    /** indicates, that the requested route of an API request is restricted */
    restricted?: boolean;
    /** the version of the api the request asked for (`/api/v<n>`, `/api` is the newest) */
    api_version?: number;
    /** the resource of hubsome an api request is for, null for an extension or a custom resource - see `routeApiVersion` */
    api_resource?: string | null;
    /**
     * the member the api key of the request acts for - it reaches what the member access rules open to the member,
     * and of that what the key is allowed (see `getApiMember`)
     */
    api_member?: {
        resource: ResourceIdentifier;
        uuid: ResourceUUID;
    };
    /** true if the request's Sec-Fetch-Site header is "same-origin" - i.e. it came from a fetch() on a page this instance served, not an arbitrary external caller */
    trusted_frontend?: boolean;
    /**
     * the member of a member token the request came with - set instead of `session.api`. the request is answered
     * from the session context of the member, see `getMemberToken`
     */
    member_access?: {
        resource: ResourceIdentifier;
        uuid: ResourceUUID;
        token_uuid: ResourceUUID;
        session_key: SessionId;
    };
    connection: SessionConnection;
    status?: any;
    _extension?: {
        utility: Record<string, any>;
    };
    inject?: {
        header?: string;
        footer?: string;
    };
}

export type HTTPResponse = Response<any, ResLocals>;

export interface Session extends QueryResultRow {
    id: number;
    session_id: SessionId;
    data: SessionDataRaw;
    created_at: Date;
    expires_at: number;
    updated_at: Date | null;
}

export type SessionIssuerData = {
    resource: Exclude<ResourceIdentifier, "setup">;
    uuid: ResourceUUID;
};

export type SessionConnection = {
    /** the id of the request, by which its socket and its listeners belong to it */
    client_uuid: ClientUUID | null;
    request: {
        original_url: string | null;
        base_url: string | null;
        path: string | null;
        query: Record<string, any> | null;
        param: string[] | null;
        resource: Site["_resource"] | null;
        resource_uuid: Site["uuid"] | null;
        resource_slug: Site["slug"] | null;
        /** the resource the request was addressed to, if the site was requested via a resource alias */
        resource_alias: SharedTemplate | null;
        /** the language of the website - null in the backend, which has a language of its own */
        locale: string | null;
        /** the language of the backend, set by the route of the backend */
        locale_backend?: "de" | "en";
        initial: boolean;
        site: Site | null;
    };
};

export type SessionCacheBase = Omit<
    SessionCache,
    "config" | "setting" | "site"
>;

export type SessionCache = {
    [K in Exclude<ResourceTable, "theme">]?: Record<string, any>[] | null;
} & {
    /** the installed themes in the backend, the active one with the values of its options on the website */
    theme?: Record<string, any>[] | ThemeContext | null;
    config: CoreConfig;
    connection: SessionConnection;
    session: SessionData;
    setting: Setting;
    site: {
        name: SettingCoreLink["root"]["name"];
        url: {
            root: SettingCoreLink["root"];
            path?: string | undefined;
            base?: string | undefined;
        };
    };
    /** indicates, that on the next check of the variable the cache should be cleared */
    _clear?: boolean | undefined;
    /** the temp values of the page a listener or an extension runs for - gone with the next page load */
    _tmp?: Record<string, any> | undefined;
};

/**
 * the member of a session (`session.member`): the dataset of `member` or of a custom resource built on the member
 * template, plus what `getMember` adds to it on every request
 */
export interface SessionMember extends MemberTemplate {
    /** the published pages a policy opens for this member, in every language */
    page?: Page[];
    /** the published posts a policy opens for this member, in every language */
    post?: Post[];
    /** the published articles a policy opens for this member, with their custom media (`file.media.custom`) - only set while articles are cached */
    article?: Article[];
    /** the cart items of this member */
    cart?: Cart[] | null;
    /** the subscriptions of this member, e.g. for a theme that lets a paid membership in */
    subscription?: Subscription[] | null;
}

export interface SessionData {
    id: SessionId;
    locale: string;
    /** see `SessionDataRaw["timezone"]` */
    timezone?: string;
    cookie_consent: {
        submit?: boolean;
        consent?: Cookie["uuid"][] | null;
    };
    signin?:
    | {
        frontend?: boolean;
        backend?: boolean;
        private?: boolean;
    }
    | undefined;
    api?: API | undefined;
    guest?: Guest | undefined;
    member?: SessionMember | undefined;
    user?: User | undefined;
    issuer?:
    | {
        frontend?: SessionIssuerResourceFrontend | undefined;
        backend?:
        | { resource: "setup" }
        | SessionIssuerResourceBackend
        | undefined;
        api?: SessionIssuerResourceAPI | undefined;
    }
    | undefined;
    script?: Script[] | null;
}

import "express-session";
import { Session as ExpressSession } from "express-session"; // Session importieren
import type { EventEmitter } from "stream";

// Eigene, verpflichtende Session-Daten definieren
export interface SessionDataRaw {
    id: SessionId;
    /**
     * an app signin that waits for the member to sign in - set by `/signin/authorize`
     */
    app_authorize?: {
        client_id: string;
        redirect_uri: string;
        state: string;
        code_challenge: string;
        device: string | null;
        /** `create`: the app asked for the signup page rather than the signin page (`prompt=create`) */
        prompt?: "create" | null;
        created_at: number;
    };
    /**
     * the address of a restricted page a visitor was sent to the signin from - opened once the session is signed in,
     * whichever way it signed in (passkey, mail code, link opened in the same browser)
     */
    signin_return?: {
        path: string;
        created_at: number;
    };
    cookie_consent: {
        submit?: boolean;
        consent?: string[] | null;
    };
    signin?: {
        frontend?: boolean;
        backend?: boolean;
        private?: boolean;
    };
    issuer?: {
        frontend?: SessionIssuerData;
        backend?: SessionIssuerData;
        api?: SessionIssuerData;
    };
    api?: {
        uuid: string;
    };
    guest?: {
        uuid: string;
    };
    member?: {
        uuid: string;
    };
    user?: {
        uuid: string;
    };
    locale: string;
    /** the iana time zone the browser reported over the socket, which dates are shown in - see `setSessionTimezone` */
    timezone?: string;
}

/**
 * a share link resolved by the functional share route and rendered further
 * down by the frontend pipeline - either what the link opens, or the status it was refused with
 */
export type ShareRequest =
    | {
        share: ShareLink;
        /** the shared record from the core cache - null for a `file` share */
        data: ResourceBase | null;
        /** the shared directory tree, only for a `file` share */
        file_tree: FileRecurred | null;
        /** the directory of a `file` share the request asked for */
        path: string | null;
        error?: undefined;
    }
    | {
        /** a `Status` - described by its shape, as themes include this file too */
        error: { code: number; message: string; type: string | undefined };
    };

declare module "express-serve-static-core" {
    interface Request {
        session: ExpressSession & SessionDataRaw;
        /** set by the functional share route for a request carrying a share token */
        share?: ShareRequest;
    }
}

export type SessionIssuerFrontend = "guest" | "member";
export type SessionIssuerBackend = "user";
export type SessionIssuerAPI = "api";
export type SessionIssuer =
    | SessionIssuerFrontend
    | SessionIssuerBackend
    | SessionIssuerAPI;
export type SessionIssuerResourceFrontend = Guest | Member;
export type SessionIssuerResourceBackend = User;
export type SessionIssuerResource =
    | API
    | SessionIssuerResourceFrontend
    | SessionIssuerResourceBackend;
export type SessionIssuerResourceAPI = API;

export interface DatabasePoolConnectionOptions {
    max: number;
    host: string;
    database: string;
    port: number;
    user: string;
    password: string;
}

export type DatabaseClientConnectionOptions = Omit<DatabasePoolConnectionOptions, "max">

export interface DatabaseColumnDefinition {
    type: string;
    name?: string;
    required?: boolean;
    unique?: boolean;
    unsigned?: boolean;
    auto_increment?: boolean;
    localize?: boolean;
    /**
     * the blocks of the editor (JSONB) - served with their html as `<column>_html`, which is what gets translated, and
     * its css and js as `<column>_css` and `<column>_js`
     */
    editor?: {
        /** the types of blocks the column takes - a write with another is refused */
        card: EditorContent["type"][];
    };
    default?: any;
    on_update?: string;
}

/** what a migration writes the database with: the connection of the start (`database:prepare`) or the pool */
export type MigrationClient = Pick<ClientBase, "query">;

/**
 * a change of the data hubsome makes once, on the way from one version to the next (`app/src/migrations`) - unlike the
 * tables, columns, settings and pages an update added, which `database:prepare` creates from the definitions
 */
export interface Migration {
    /** the name of its file without the extension, `<yyyy-mm-dd>-<name>` - the migrations run in this order */
    id: string;
    /** what it changes, shown in the log and by `npm run migrate` */
    description: string;
    /**
     * `auto`: on the next start (`database:prepare`), once - and again after a backup was restored. `manual`: only through
     * `npm run migrate <id>`, e.g. for a change an administrator has to start knowingly
     */
    mode: "auto" | "manual";
    /**
     * false keeps an `auto` one that ran from running again after a backup was restored - for a change of what no backup
     * holds (`backupTableSkip`), e.g. a table that was renamed: its old name may belong to something else by then
     */
    again?: false;
    /** must be safe to run again: a start may break off, and a restored backup brings older data back */
    run(client: MigrationClient): Promise<void>;
}

export interface DatabaseTableDefinition<
    T = Record<string, any>,
    K = Record<string, any>
> {
    column: Record<string, DatabaseColumnDefinition>;
    /** indexes beyond the unique constraints, created if missing - an index is never dropped again */
    index?: DatabaseIndexDefinition[];
    insert?: Record<string, any>[];
    check?: string[];
    defaultInsertCheck?: (
        records: (T extends void ? Record<string, any> : T)[] | null
    ) => Promise<[K[] | null, T[] | null]> | [K[] | null, T[] | null];
    deleteColumnCheck?: (value: string) => Promise<boolean> | boolean;
    /**
     * columns an update of hubsome gave up - dropped on start by database:prepare from the table and from
     * every custom resource built on it, as database:sanitize would. only these are dropped on start, so an
     * older version starting against a newer database never drops the columns it does not know yet.
     * a column taken out of `column` belongs here - otherwise it stays with its data on every instance that only
     * starts with database:prepare, is read with the rows and delivered (e.g. by the api). database:prepare warns
     * about such columns on start
     */
    columnDropped?: string[];
    /**
     * columns an update of hubsome renamed, as `{ old: new }` - renamed with their data on start by database:prepare
     * and by database:sanitize, in the table and in every custom resource built on it, before the columns are
     * synced (which would drop the old one and add the new one empty). a table that has the new column already is
     * left as it is
     */
    columnRenamed?: Record<string, string>;
}

export interface DatabaseIndexDefinition {
    /**
     * unique across the database, e.g. `event_resource`
     * defaults to the table name and the columns, e.g. `event_resource_event_created_at` - required for an index of a template,
     * as it is created on the table of every custom resource built on it as well
     */
    name?: string;
    column: string[];
    /** creates a unique index - fails (and is skipped) as long as duplicate values exist */
    unique?: boolean;
}

export interface DatabaseTableDefinitionList<T = Record<string, any>> {
    [key: string]: DatabaseTableDefinition<T>;
}

export interface DatabaseCoreTableDefinition {
    [key: string]: any;
    setup: DatabaseTableDefinition;
}

export type DatabaseCoreTableDefinitionList = Record<
    CoreResource | "shared",
    DatabaseCoreTableDefinition
>;

export type DatabaseTablesDefinition = Record<
    string,
    DatabaseCoreTableDefinition
>;

export interface ExtendableResource {
    resource: ResourceIdentifier;
    code: string;
}

export interface SettingCoreAccessPrivatePasswordDataset {
    value: string;
    description?: string | null;
}

export type SettingKind = "core" | "theme";

export type SettingCoreType =
    | "access"
    | "article"
    | "brand"
    | "image"
    | "language"
    | "link"
    | "linkage"
    | "router"
    | "security"
    | "seo"
    | "social"
    | "status"
    | "order"
    | "invoice"
    | "backup";

export type SettingThemeType = "view" | "editor" | "consent" | "config";

export type SettingType = SettingCoreType | SettingThemeType;

export interface SettingRawShared extends QueryResultRow {
    id: number;
    updated_at: Date | null;
    updated_by: string;
    kind: SettingKind;
    type: SettingType;
}

export interface SettingInsert {
    kind: SettingKind;
    type: SettingType;
    data: Record<string, any> | string;
}

export interface SettingRawCoreAccess extends SettingRawShared {
    type: "access";
    data: SettingCoreAccess;
}

export interface SettingRawCoreArticle extends SettingRawShared {
    type: "article";
    data: SettingCoreArticle;
}

export interface SettingRawCoreBrand extends SettingRawShared {
    type: "brand";
    data: SettingCoreBrand;
}

export interface SettingRawCoreImage extends SettingRawShared {
    type: "image";
    data: SettingCoreImage;
}

export interface SettingRawCoreLanguage extends SettingRawShared {
    type: "language";
    data: SettingCoreLanguageRaw;
}

export interface SettingRawCoreLink extends SettingRawShared {
    type: "link";
    data: SettingCoreLink;
}

export interface SettingRawCoreLinkage extends SettingRawShared {
    type: "linkage";
    data: SettingCoreLinkageRaw;
}

export interface SettingRawCoreRouter extends SettingRawShared {
    type: "router";
    data: SettingCoreRouter;
}

export interface SettingRawCoreOrder extends SettingRawShared {
    type: "order";
    data: SettingCoreOrder;
}

export interface SettingRawCoreInvoice extends SettingRawShared {
    type: "invoice";
    data: SettingCoreInvoice;
}

export interface SettingRawCoreBackup extends SettingRawShared {
    type: "backup";
    data: SettingCoreBackup;
}

export interface SettingRawCoreSecurity extends SettingRawShared {
    type: "security";
    data: SettingCoreSecurity;
}

export interface SettingRawCoreSEO extends SettingRawShared {
    type: "seo";
    data: SettingCoreSEO;
}

export interface SettingRawCoreSocial extends SettingRawShared {
    type: "social";
    data: SettingCoreSocial;
}

export interface SettingRawCoreStatus extends SettingRawShared {
    type: "status";
    data: SettingCoreStatus;
}

export interface SettingRawThemeView extends SettingRawShared {
    type: "view";
    data: SettingThemeView;
}

export interface SettingRawThemeEditor extends SettingRawShared {
    type: "editor";
    data: SettingThemeEditor;
}

export interface SettingRawThemeConsent extends SettingRawShared {
    type: "consent";
    data: SettingThemeConsent;
}

export interface SettingRawThemeConfig extends SettingRawShared {
    type: "config";
    data: SettingThemeConfig;
}

export type SettingRaw =
    | SettingRawCoreAccess
    | SettingRawCoreArticle
    | SettingRawCoreBrand
    | SettingRawCoreImage
    | SettingRawCoreLanguage
    | SettingRawCoreLink
    | SettingRawCoreLinkage
    | SettingRawCoreRouter
    | SettingRawCoreOrder
    | SettingRawCoreInvoice
    | SettingRawCoreBackup
    | SettingRawCoreSEO
    | SettingRawCoreSecurity
    | SettingRawCoreSocial
    | SettingRawCoreStatus
    | SettingRawThemeView
    | SettingRawThemeEditor
    | SettingRawThemeConsent
    | SettingRawThemeConfig;

/**
 * what a self service registration is allowed to do:
 * - `disabled` - no signup at all, the request route answers 403
 * - `approval` - the account is created but stays inactive until a user ticks "Aktiv" on it
 * - `direct` - the account is active the moment the mailed link is redeemed
 */
export type SettingCoreAccessSignupMode = "disabled" | "approval" | "direct";

/**
 * how the domain list of a signup is read:
 * - `include` - only addresses on one of the listed domains may register, an empty list lets nobody
 *   in. this is the default, because a list that is read the other way round would silently open the
 *   signup to everybody the moment it is emptied
 * - `exclude` - every address may register except the ones on a listed domain, an empty list lets
 *   everybody in
 */
export type SettingCoreAccessSignupDomainMode = "include" | "exclude";

/**
 * one entry of the domain list. the description is for whoever reads the setting later - a bare list
 * of domains says nothing about why any of them is on it
 */
export interface SettingCoreAccessSignupDomainDataset {
    value: string;
    description?: string | null;
}

export interface SettingCoreAccessSignup {
    mode: SettingCoreAccessSignupMode;
    domain: {
        mode: SettingCoreAccessSignupDomainMode;
        /**
         * whether a listed domain also covers everything below it - `example.com` then also matches
         * `mail.example.com`. off by default: under `include` it would widen the gate to subdomains
         * nobody listed, and under `exclude` it is usually what is actually meant
         */
        subdomain: boolean;
        list: SettingCoreAccessSignupDomainDataset[] | null;
    };
    /**
     * rejects a plus tag in the local part (`name+anything@domain`).
     *
     * every major mail host delivers those to the same mailbox, so one address yields unlimited
     * distinct looking registrations - which is exactly what a signup gate is there to prevent
     */
    block_subaddressing: boolean;
    /**
     * rejects shared role mailboxes (`info@`, `admin@`, `noreply@` and the like).
     *
     * they belong to a function rather than to a person, so an account on one can not be tied to
     * anybody and is usually read by several people at once
     */
    block_role_address: boolean;
}

export interface SettingCoreAccess {
    frontend: {
        member: {
            active: boolean;
            filter: string | null;
            signup: SettingCoreAccessSignup;
            /** the mails around a signup - left out on a setting from before, see the defaults in `Init` */
            mail?: {
                /** a member who signed up and is active right away gets a welcome mail */
                welcome: boolean;
                /** a member who signed up gets a mail when the account is activated in the backend */
                activated: boolean;
                /** who is told about every new signup, e.g. to approve it - null for nobody */
                notify: string | null;
            };
        };
    };
    backend: {
        user: {
            active: boolean;
            filter: string | null;
        };
    };
    private: {
        active: boolean;
        password: SettingCoreAccessPrivatePasswordDataset[] | null;
    };
}

/** when the order numbers start at 1 again: never, with every year or with every month */
export type SettingCoreOrderReset = "never" | "year" | "month";

/**
 * the variables of the pattern of the order numbers, e.g. `{{year}}-{{number}}` - the date of the order, see
 * `getReferenceVariables`. `number` (the number padded to the digits) comes with them when the pattern is rendered
 */
export interface SettingCoreOrderVariables {
    /** e.g. `2026` */
    year: string;
    /** e.g. `26` */
    year_short: string;
    /** `01` to `12` */
    month: string;
    /** `01` to `31` */
    day: string;
    /** `1` to `4` */
    quarter: string;
    /** the calendar week after ISO 8601, `01` to `53` */
    week: string;
    /** the year the calendar week belongs to - around new year it may differ from `year` */
    week_year: string;
}

/** a sequence of numbers: `pattern` with `next`, padded with zeros to `digits` */
export interface SettingReference {
    /**
     * a template with `{{number}}` and the variables of `SettingCoreOrderVariables`, e.g. `SHOP-{{year}}-{{number}}`
     * - without `{{number}}` the number is put at its end, so `SHOP-` gives `SHOP-00042`
     */
    pattern: string;
    /** the next number - counted up by every order (or invoice) */
    next: number;
    /** the least number of digits, e.g. 5 gives `00042` */
    digits: number;
    /** the number starts at 1 again with every year or month - `never` (or missing, on a setting from before) counts on */
    reset?: SettingCoreOrderReset;
    /** the year (`2026`) or month (`2026-12`) `next` counts in, kept by hubsome - `null` with `reset` never */
    period?: string | null;
}

/**
 * the sequences of numbers of the settings `core.order` and `core.invoice` (their `reference`) - each setting counts
 * for itself, see setting/core/reference.ts
 */
export type ReferenceKind = "order" | "invoice";

/** the settings of the numbers as they are saved, checked - see `normalizeReference` */
export interface ReferenceNormalized {
    pattern: string;
    next: number;
    digits: number;
    reset: SettingCoreOrderReset;
}

/** what the settings of the numbers give - see `getReferencePreview` */
export interface ReferencePreview {
    /** the next number once the settings are saved */
    number: string;
    /** with `reset`: the first number of the next year or month and the day it starts with (`yyyy-mm-dd`) */
    reset: { from: string; number: string } | null;
}

export interface SettingCoreOrder {
    /** the order number of every order hubsome creates */
    reference: SettingReference;
    mail: {
        /** the buyer gets the mails of the order (created, status changed, cancelled) */
        customer: boolean;
        /** an address that gets a copy of every new order, e.g. the one of the shop - `null` for none */
        notify: string | null;
    };
}

/** how a run of the backups ended */
export interface BackupRun {
    at: string;
    status: "success" | "error";
    error: string | null;
}

interface BackupTargetShared {
    uuid: ResourceUUID;
    name: string;
    active: boolean;
    /** how many backups stay there - older ones hubsome made are deleted, null keeps all */
    keep: number | null;
    last?: BackupRun | null;
}

/** a bucket of S3 or of a storage with the same api. `secret_key` is stored encrypted */
export interface BackupTargetS3 extends BackupTargetShared {
    type: "s3";
    config: {
        /** e.g. `https://fsn1.your-objectstorage.com` - without, the one of AWS in the region */
        endpoint: string | null;
        region: string | null;
        bucket: string;
        prefix: string | null;
        access_key: string;
        secret_key: string | null;
        /** the bucket in the path instead of the host, e.g. for MinIO */
        path_style: boolean;
    };
}

/** a folder of Google Drive - of a Google account (`refresh_token`), or shared with a service account */
export interface BackupTargetGoogleDrive extends BackupTargetShared {
    type: "google_drive";
    config: {
        client_id: string | null;
        client_secret: string | null;
        refresh_token: string | null;
        service_account_secret: string | null;
        /** null for a folder hubsome makes itself */
        folder_id: string | null;
    };
}

/** a directory of a server over FTP (with or without TLS) or SFTP (SSH). `password` and `private_key` are stored encrypted */
export interface BackupTargetFtp extends BackupTargetShared {
    type: "ftp";
    config: {
        /** missing in a target stored before SFTP - it is FTP */
        protocol: "ftp" | "sftp";
        host: string;
        port: number | null;
        user: string;
        /** with a `private_key`, its passphrase */
        password: string | null;
        path: string | null;
        /** FTP only */
        secure: "none" | "explicit" | "implicit";
        /** FTP only: takes any certificate, e.g. a self-signed one */
        certificate_any: boolean;
        /** SFTP only: logs in with this key (e.g. OpenSSH or PEM) instead of the password */
        private_key: string | null;
        /** SFTP only: the fingerprint of the key of the server (`SHA256:…`) - without, every key is taken */
        host_key: string | null;
    };
}

export type BackupTarget = BackupTargetS3 | BackupTargetGoogleDrive | BackupTargetFtp;

/** where backups are copied to - every call throws a text when it fails */
export interface BackupStorage {
    upload: (file: { path: string; name: string; size: number }) => Promise<void>;
    list: () => Promise<{ id: string; name: string }[]>;
    remove: (id: string) => Promise<void>;
}

/** the plan of the backups hubsome makes on its own */
export interface SettingCoreBackup {
    active: boolean;
    schedule: {
        interval: "daily" | "weekly" | "monthly";
        /** `hh:mm`, in the time zone of the instance (`APP_TIMEZONE`) */
        time: string;
        /** with `weekly`: 1 (monday) to 7 */
        weekday: number;
        /** with `monthly`: 1 to 28 */
        day: number;
    };
    /** how many of them stay on the instance */
    keep: number;
    /** the media, files and themes go to the targets as well, as an archive */
    content: boolean;
    /** the passphrase the keys go along with to the targets (stored encrypted) - without, a backup is no use on another instance */
    password: string | null;
    /** the users who get a mail at their email address when a backup failed - one that was deleted or is switched off gets none. null for nobody */
    notify: ResourceUUID[] | null;
    /** where the backups are copied to - null for nowhere */
    target: BackupTarget[] | null;
    /** when the plan was switched on or changed */
    since: string | null;
    last: BackupRun | null;
}

export interface SettingCoreInvoice {
    /**
     * the invoice is made by hubsome: with the order if it is paid already or paid by invoice, otherwise as soon as
     * its status is `confirmed` or later. off, an invoice is made in the backend or by the hook `order/invoice/create`
     */
    automatic: boolean;
    /** the numbers of the invoices - a sequence of its own, a cancellation takes the next number as well */
    reference: SettingReference;
    /**
     * the business that writes the invoices: its name, address, tax number or vat id, contact and bank account are
     * printed on them. null takes the business of the brand (`setting.core.brand`) - another one e.g. when a
     * subsidiary sells what the website of the parent company offers
     */
    business: {
        uuid: ResourceUUID | null;
    };
    /** the days until the payment of an open invoice is due - null prints none */
    due_days: number | null;
    /** a text at the end of the invoice, e.g. for small businesses the note on § 19 UStG */
    note: string | null;
}

export interface SettingCoreArticle {
    relationship: {
        parent: {
            inherit: boolean;
            overwrite: boolean;
        };
    };
}

export interface SettingCoreBrand {
    business: {
        uuid: ResourceUUID | null;
    };
}

export interface SettingCoreImage {
    size: {
        /** also used as suffix for the generated media files (e. g. `avatar_{name}.webp`) */
        name: string;
        /** either a width or a height need to be defined */
        width: number | null;
        /** either a width or a height need to be defined */
        height: number | null;
    }[];
}

export interface SettingCoreLanguageRaw {
    available: Country["uuid"][];
    /**
     * - `parameter`: the language is the first part of every address, e.g. `/de/test`. an address without
     * one is redirected to the one with the preferred language, an address with a
     * language that is not offered to the one with the preferred language in its place
     * - `session`: no address carries a language, it is the preferred one. it is switched by the session
     * (`session.setLocale` of the listeners) or by the query `?locale=<code>`, which the alternate links
     * for search engines use. an address with a language in front (e.g. an older link) is redirected to
     * the one without it
     */
    method: "parameter" | "session";
}

export interface SettingCoreLanguage
    extends Omit<SettingCoreLanguageRaw, "available"> {
    available: Country[];
}

export interface SettingCoreLink {
    root: {
        name: string;
        url: string;
    };
    backend: {
        namespace: string;
    };
}

export interface LinkageClientRaw {
    domain: string;
    api_uuid: ResourceUUID;
    /**
     * the access token of the api this instance notifies the client with - its own, so it can be
     * revoked on its own. it is sent along, so unlike the hashed token in the token table it is kept
     * here, encrypted like any other credential this instance uses itself
     */
    token_uuid: ResourceUUID | null;
    /** the token itself, encrypted - see `token_uuid` */
    token: string | null;
    active: boolean;
}

export interface LinkageClient extends LinkageClientRaw {
    api: API;
}

/** a token `setting/core/update-linkage` created for a client - the one time it is in plain text */
export interface LinkageClientTokenCreated {
    domain: string;
    token_uuid: ResourceUUID;
    token: string;
}

export interface LinkageServer {
    domain: string;
    token: string;
    overwrite: boolean;
    active: boolean;
}

export interface SettingCoreLinkage {
    server: LinkageServer[] | null;
    client: LinkageClient[] | null;
}

export interface SettingCoreLinkageRaw {
    server: LinkageServer[] | null;
    client: LinkageClientRaw[] | null;
}

/** the statuses a redirect may answer with: 301 and 308 permanent, 302 and 307 temporary - 307 and 308 keep the method */
export type RouterRedirectStatus = 301 | 302 | 307 | 308;

/** a redirect of the website, see scripts/route/redirect.ts */
export interface RouterRoute {
    /** the path of the instance it starts at, e.g. `/old-page` - without query, without a trailing slash */
    url_source: string;
    /** a path of the instance (with query and hash, if any) or an address of another website (`http://`, `https://`) */
    url_target: string;
    http_status: RouterRedirectStatus;
    active: boolean;
    /** created by hubsome when the address of an item changed - its paths are without the language */
    automatic?: boolean;
    /** the item an automatic redirect was created for */
    resource?: ResourceIdentifier | null;
    resource_uuid?: ResourceUUID | null;
    /** when it was created, as an iso date */
    created_at?: string | null;
}

export interface SettingCoreRouter {
    /** the redirects of the website - with `active` off, none of them is followed */
    routes: RouterRoute[] | null;
    active: boolean;
    /** a redirect from the old address of an item to its new one, created when its address changes */
    automatic: {
        active: boolean;
        http_status: RouterRedirectStatus;
    };
}

export interface SettingCoreSecurity {
    session: {
        general: {
            key: string;
            window: number;
        };
        api: {
            window: number;
        };
        signin: {
            token: {
                window: number;
                window_offset: number;
            };
        };
    };
    token: {
        length: number;
    };
    /**
     * the content security policy, see shared/csp.ts - a setting from before has none: the backend is protected then, the
     * website is not, as a theme may bring scripts the policy blocks (`report` tells which)
     */
    csp?: {
        backend: CspMode;
        frontend: CspMode;
    };
}

export interface RobotRule {
    user_agent: string;
    allow: string[] | null;
    disallow: string[] | null;
}

export interface SettingCoreSEO {
    robots: {
        rules: RobotRule[];
    };
    /** the posts as a feed at `/feed.xml` (Atom) and `/rss.xml` (RSS) - on, if a setting from before leaves it out */
    feed?: {
        active: boolean;
    };
    /** what the website offers ai agents */
    ai: {
        /** `/llms.txt`: the public content of the website as a markdown index (https://llmstxt.org) */
        llms: {
            active: boolean;
            /** the summary under the name of the website - without one, the description of the start page */
            summary: string | null;
        };
        /** `/.well-known/ai-catalog.json`: the ai artifacts of the website (https://github.com/Agent-Card/ai-catalog) */
        catalog: {
            active: boolean;
            /** whether the catalog names the mcp server of hubsome (`/mcp`, an api token is still required to use it) */
            mcp: boolean;
        };
    };
}

export interface SettingCoreSocial {
    facebook: {
        url: string;
    };
    linkedin: {
        url: string;
    };
    youtube: {
        url: string;
    };
    website: {
        url: string;
    };
}

export interface SettingCoreStatus {
    /**
     * the maintenance mode set in the backend: the website answers its visitors with the view `maintenance` and the
     * status 503 - users signed in to the backend still see it. the backend, the api and the mcp server keep working
     */
    maintenance: {
        active: boolean;
        /** what the view `maintenance` tells the visitors, e.g. when the website is back - empty: the text of the view */
        message?: string | null;
    };
    setup: {
        complete: boolean;
        /**
         * the address step of the setup was saved - its values are prefilled from the config, so they only count
         * once someone confirmed them. missing on an instance set up before
         */
        link_confirmed?: boolean;
        /** the language step of the setup was saved - a default language is set before, see `link_confirmed` */
        language_confirmed?: boolean;
    };
    /**
     * the anonymous heartbeat to hubsome.dev - see scripts/core/telemetry.ts. missing on an instance from before
     */
    telemetry?: {
        /** the random id the instance reports with - created on the first heartbeat, never derived from anything */
        instance_id: string | null;
    };
}

export interface Setting {
    core: {
        access: SettingCoreAccess;
        article: SettingCoreArticle;
        image: SettingCoreImage;
        language: SettingCoreLanguage;
        link: SettingCoreLink;
        linkage: SettingCoreLinkage;
        router: SettingCoreRouter;
        order: SettingCoreOrder;
        invoice: SettingCoreInvoice;
        backup: SettingCoreBackup;
        security: SettingCoreSecurity;
        seo: SettingCoreSEO;
        social: SettingCoreSocial;
        status: SettingCoreStatus;
        brand: SettingCoreBrand;
    };
    theme: {
        view: SettingThemeView;
        editor: SettingThemeEditor;
        consent: SettingThemeConsent;
        config: SettingThemeConfig;
    };
}

/** what the users of the backend set for the options of the themes, see `theme/option` */
export interface SettingThemeConfig {
    /** by the directory of the theme - only the values that differ from the default of their option */
    value: Record<string, ThemeConfigValues>;
}

/** how the content of the editor is marked up on the website */
export interface SettingThemeEditor {
    /**
     * the prefix of the classes and custom properties of the cards (e.g. `hs-` for `hs-callout`, `--hs-color-info`) -
     * lowercase letters, digits, `-` and `_`, empty for none
     */
    class_prefix: string;
    /**
     * how many levels of cards may be nested - 1 for none, 3 for e.g. a section with columns with a faq. at most
     * `editorDepthLimit` (see `editor-card`), the limit of the code
     */
    max_depth: number;
    /**
     * whether the basic styles of the cards are delivered (those of the cards a page shows, see `editor/card-asset`):
     * `theme` as the active theme says (`setting.editor.default_styles` of its config.json, delivered unless it is
     * false), `on` always, `off` never
     */
    default_styles: SettingThemeEditorDefaultStyles;
}

export type SettingThemeEditorDefaultStyles = "theme" | "on" | "off";

/** the cookie banner hubsome generates for the website, see `theme/consent` */
export interface SettingThemeConsent {
    /**
     * whether the banner is generated: `theme` as the active theme says (`setting.consent.banner` of its config.json,
     * off unless it is true), `on` always, `off` never - a theme that brings a banner of its own keeps it
     */
    banner: SettingThemeConsentBanner;
    /** the heading of the banner, a term of the dictionary of the website - null for the text of hubsome */
    title: string | null;
    /** the text below the heading, a term of the dictionary of the website - null for the text of hubsome */
    description: string | null;
    /** the address of the privacy policy, linked in the banner - null for no link */
    privacy_url: string | null;
}

export type SettingThemeConsentBanner = "theme" | "on" | "off";

export type ConsentBannerPosition = "bottom" | "center";

/** the texts of the cookie banner - in the language of the visitor through the dictionary of the website, see `theme/consent-banner` */
export interface ConsentBannerText {
    title: string;
    description: string;
    accept_all: string;
    necessary_only: string;
    save: string;
    settings: string;
    privacy: string;
    required: string;
    type: Record<Cookie["type"], string>;
}

export interface SettingThemeView {
    mapping: SettingThemeViewMapping[] | null;
}

export interface SettingThemeViewMapping {
    type: "view" | "layout";
    tag_uuid: ResourceUUID;
    view: string;
}

export interface AcceptLanguageHeaderDefinition {
    language: string;
    locale: string;
    quality: number;
}

export interface CoreStatusConnection {
    authorized: boolean;
    updated_at: Date | null;
    permission: APIConfigPermission;
    rate_limit: API["rate_limit"];
    resource: ResourceIdentifier[] | null;
}

export interface CoreStatusSystemDataset {
    value: number;
    unit: string;
    compiled: string;
}

export interface DatabaseTableSizeDatasetExtension {
    size: CoreStatusSystemDataset;
}

export interface CoreStatusSystemInstanceVersion {
    public: string;
    /** the latest commit - null where the source code is no git repository, e.g. in the docker image */
    hash: {
        full: string;
        short: string;
    } | null;
    subject: string | null;
    created_at: Date | null;
}

export interface CoreStatusSystemRequestDataset {
    per_minute: number;
    per_second: number;
}

interface CoreStatusSystemDatabaseTable
    extends Omit<DatabaseTableSizeDataset, "size"> {
    size: CoreStatusSystemDataset;
}

export interface CoreStatusSystem {
    cpu: {
        user: number;
        system: number;
    };
    database: {
        table: CoreStatusSystemDatabaseTable[];
        total: {
            amount: number;
        };
    };
    host: {
        architecture: string;
        platform: string;
        processor: CpuInfo[];
        uptime: CoreStatusSystemDataset;
        node: {
            version: string;
        };
    };
    instance: {
        backend: {
            namespace: Setting["core"]["link"]["backend"]["namespace"];
            url: Setting["core"]["link"]["root"]["url"];
        };
        name: Setting["core"]["link"]["root"]["name"];
        url: Setting["core"]["link"]["root"]["url"];
        version: CoreStatusSystemInstanceVersion;
    };
    memory: {
        free: CoreStatusSystemDataset;
        total: CoreStatusSystemDataset;
        rss: CoreStatusSystemDataset;
        heap: {
            total: CoreStatusSystemDataset;
            used: CoreStatusSystemDataset;
        };
        external: CoreStatusSystemDataset;
        array_buffers: CoreStatusSystemDataset;
    };
    server: {
        request: {
            frontend: CoreStatusSystemRequestDataset;
        };
    };
    storage: {
        total: CoreStatusSystemDataset;
        free: CoreStatusSystemDataset;
        file: CoreStatusSystemDataset;
        database: CoreStatusSystemDataset;
    };
    uptime: CoreStatusSystemDataset;
}

export interface FieldType {
    uuid: string;
    name: string;
    sql_type:
    | "TEXT"
    | "VARCHAR(255)"
    | "DECIMAL(20,4)"
    | "DECIMAL(20,8)"
    | "BIGINT"
    | "BOOLEAN"
    | "VARCHAR(50)"
    | "TIMESTAMP"
    | "JSONB";
}

export interface ExtensionConfigApiEndpointDefinition {
    method: HTTPMethod;
    /** an express-style path relative to /api, supporting any number of static
     * and ":param" dynamic segments, e.g. "/report", "/report/:uuid", "/order/:uuid/refund" */
    path: string;
    /** the name of the export of the extension that answers */
    callback: string;
    /** true (the default): only an api key with the permission reaches it */
    restricted?: boolean;
    /** true: only the website reaches it. false by default */
    internal?: boolean;
    /** false answers the endpoint without a session - see `session` of `api.register` */
    session?: boolean;
    id?: string | null;
}

/** what an extension adds to the API answer of an item of a resource, see `setting.core.api.extend` */
export interface ExtensionConfigApiExtendDefinition {
    /** the key the result is added under */
    id: string;
    /** the name of the export of the extension, called with `(options, session, context)` */
    callback: string;
    /** true: the result of the export is awaited */
    async?: boolean;
    property?: {
        /** keys that are removed from the result */
        exclude?: string[];
    };
}

/** the config.json of an extension - its schema is `extensionConfigSchema` (scripts/extension/config-schema.ts) */
export interface ExtensionConfig {
    /** the JSON Schema of the file, for the editor: https://hubsome.dev/schema/extension-config.json */
    $schema?: string;
    information: {
        name: string;
        version: string;
        description: string;
        author: string;
        license: string;
    };
    setting?: {
        core?: {
            api?: {
                /** endpoints without code, see `api.register` */
                register?: ExtensionConfigApiEndpointDefinition[];
                /** additions to the API answers of a resource, by the code of the resource */
                extend?: Record<string, ExtensionConfigApiExtendDefinition[]>;
            };
        };
    };
    member_access?: {
        /** true: the listeners of the extension read and write as the member of the session */
        enforce?: boolean;
    };
}

export interface InputValidationResult {
    valid: boolean;
    request: string;
    error: string;
}

export interface DatabaseTableSizeDataset extends QueryResultRow {
    name: string;
    size: number;
    amount: number;
}

export type WorkbookFormat = "xlsx" | "csv" | "json";
export type WorkbookDataFormat = "raw" | "default";
export type WorkbookTextFormat = "markdown" | "html" | "plain";

export type FileUnit = "mb" | "kb" | "gb" | "auto";
export type TimeUnit = "ms" | "s" | "min" | "h";

export interface APIResponse<T = void> {
    status: "success" | "error";
    time: string;
    data: T;
}

export interface SearchOptions {
    /** an array of all resource identifiers that should be searched in */
    resource?: ResourceIdentifier[];
    /** limit the result length per resource, if options.resource is provided */
    limit_resource?: number;
    /** an array containing all properties that should be searched in */
    property?: string[];
    /** take the data from the core cache instead of the resources actually available for the session issuer
     * only valid for frontend searches */
    core?: boolean;
    /**
     * entries searched along with the items of the resources for this call only - e.g. the sections of a theme or
     * the pages of an external shop, which are no items of a resource. hubsome matches them against the query
     * like the entries of `search/register`
     */
    entry?: SearchEntry[];
    /**
     * the session the backend search is made for: the entries of `search/register` get its user and language, and
     * the entries of a page of the backend the user may not open are left out. only valid for backend searches -
     * the frontend search takes the session as its first argument
     */
    session_id?: SessionId;
}

/**
 * a result of the search that is no item of a resource - a page of the backend, a section of a theme, a page of an
 * external service. found by its title, description, keywords and address. it is listed in the result under its
 * `group`, next to the items of the resources, and carries `_entry: true` there
 */
export interface SearchEntry {
    /**
     * the key of the result the entry is listed under, e.g. `menu` or `section`. the code of a resource puts it into
     * the list of that resource
     */
    group: string;
    /** the name of the group the backend shows (its tab and heading) - the name of the resource or `group` without */
    group_label?: string;
    /** what is shown and searched */
    title: string;
    /** a line below the title, searched as well */
    description?: string;
    /** more terms the entry is found by, not shown - e.g. synonyms, or the english name in a german backend */
    keyword?: string[];
    /** where the result leads */
    url: string;
    /** the name of an icon of the backend (a file of its icons without the ending) */
    icon?: string;
    /** backend only: the components of a role of which the user needs one, see the roles of the backend */
    component?: string[];
    /** anything else the template of the result needs */
    [key: string]: unknown;
}

/** what the function of a search source gets along with the query */
export interface SearchSourceContext {
    target: "backend" | "frontend";
    /** the session the search is made for - null for a search without one (e.g. of an extension) */
    session_id: SessionId | null;
    /** the issuer of the session in the target - a user in the backend, a member or guest in the frontend */
    issuer: { resource: string; uuid: ResourceUUID } | null;
    /** the language of the session in the target */
    locale: string;
    /** a term in the language of the session, like `utility.locale.translate` of a listener */
    translate: (term: string, value?: Record<string, unknown> | null, translation?: Record<string, string> | null) => string;
}

/**
 * a source of entries for the search of the backend or of the website, registered with `search/register` in the
 * `init` of an extension
 */
export interface SearchSourceDefinition {
    /** a name of the source, lower case letters, digits, `_` and `-` - registering it again replaces the source */
    code: string;
    /** the search the entries are found by: `backend` (the main search of the backend) or `frontend` */
    target: "backend" | "frontend";
    /**
     * the entries: a list hubsome matches against the query, or a function that returns the entries matching the
     * query itself (e.g. by a search of its own) - what it returns is taken as it is
     */
    entry: SearchEntry[] | ((query: string, context: SearchSourceContext) => SearchEntry[] | Promise<SearchEntry[]>);
}

/** the result of the main search of the backend - the temp value `search_main_result` of the listener shared/search */
export type SearchMainResult = {
    count: number;
    group: {
        /** the key of the group for the filter - the code of the resource, `entry-<group>` for entries */
        resource: string;
        icon: string;
        count: number;
        item: Record<string, any>[];
        /** a group of entries that are no items of a resource (e.g. the pages of the backend), see SearchEntry */
        entry?: boolean;
        /** the name shown for a group of entries - a group of a resource is named by its terminology */
        label?: string;
    }[];
};

export type ListenerFrontendMap = Record<string, ListenerFrontend>;
export type ListenerBackendMap = Record<string, ListenerBackend>;

export type ExtendIssuer =
    | "shared_extend"
    | "shared_get_parent"
    | "shared_get_children";


export type TableColumnDefinition = {
    /** the internal column identifier */
    id: string;
    /** the name of the column used in the table */
    name: string
}

export type TableRowDefinition = {
    [x: string]: string | number | boolean;
};

export interface ResourceExportOptions {
    format: WorkbookFormat;
    data_format?: WorkbookDataFormat;
    text_format?: WorkbookTextFormat;
}

/** the cards hubsome brings - an extension adds its own as `<extension code>/<name>`, see `EditorCardDefinition` */
export type EditorCardTypeNative =
    | "html"
    | "css"
    | "js"
    | "json"
    | "markdown"
    | "markdown-wysiwyg"
    | "mermaid"
    | "separator"
    | "image"
    | "callout"
    | "faq"
    | "button"
    | "embed"
    | "partial"
    | "list";

export type EditorContent = {
    /**
     * stays the same while the card is edited, moved or nested - unique within the content. given when the content is
     * saved, to a card that has none yet
     */
    id?: string;
    type: EditorCardTypeNative | (string & {});
    /** the text of the card - a card with fields (`EditorCardDefinition.field`) holds their values as json */
    data?: string | null;
    /** uses the `{{{content}}}` variable */
    render_template?: string | null;
}

/** what a column of editor blocks takes on write - the blocks, or html as one html block */
export type EditorContentWritten = string | null;

/** a field of a card that is edited as a form - see `EditorCardDefinition.field` */
export type EditorCardField = {
    /** the key of its value in the data of the card */
    code: string;
    /** a term of the backend, translated for the user */
    label: string;
    /** a hint below the label, a term of the backend as well */
    description?: string;
    type:
        | "text"
        | "textarea"
        /**
         * free texts, one per entry - e.g. the points of a list. stored and given to `render` as a list of strings;
         * text (a field of type textarea before) is taken as one entry per line
         */
        | "lines"
        /** text in markdown syntax, made html when the card is rendered */
        | "markdown"
        | "url"
        | "number"
        | "boolean"
        | "select"
        /** the url of an image of the media of the backend (or any url) */
        | "media"
        /** the uuid of an item of `resource` */
        | "resource"
        /**
         * the uuid of anything with an address on the website: a page, a post, or an item with a slug and a page (an
         * article, a business, a member, an item of a custom resource) - its address is given by `{{itemUrl "<uuid>"}}`
         */
        | "link"
        /** repeated groups of the fields of `field`, e.g. the questions of a faq */
        | "list"
        /**
         * cards of the editor within the card, e.g. the answer of a question or a column - stored as a list of blocks,
         * given to `render` as their html. which cards it takes: `accept`
         */
        | "editor";
    required?: boolean;
    /** the value of a new card */
    default?: string | number | boolean;
    /** text for people - translated along with the content (text, textarea, lines and markdown only) */
    translate?: boolean;
    /**
     * whether the preview of the content marks the text of the field (text, textarea, lines and markdown marked
     * `translate` - markdown as `context.markdown` renders it), so it is edited in the preview and a click on it shows
     * the field. false for a text the card reads rather than shows as it is - e.g. one it compares with a word, splits
     * or counts with, which the marks around it would change
     */
    inline?: boolean;
    /** the options of a select - their labels are terms of the backend */
    option?: { value: string; label: string }[];
    /** the resource the items of a field of type resource or a select of resources are of */
    resource?: string;
    /** the fields of one entry of a list */
    field?: EditorCardField[];
    /**
     * the types of the cards a field of type editor takes - without, every card the content around it takes. a card
     * that holds an editor itself only where the depth of the settings allows it
     */
    accept?: EditorContent["type"][];
};

/** the items of a resource with an address on the website, as a field of type link offers them */
export type EditorLinkGroup = {
    resource: ResourceIdentifier;
    /** the name of the resource in the language of the backend */
    name: string;
    item: { uuid: ResourceUUID; name: string }[];
};

/** the value of a card with fields: one value per field, a list holds a list of such objects */
export type EditorCardData = Record<string, unknown>;

/** the css and js of a content - minified null where it can not be */
export type EditorContentAsset = {
    css: string | null;
    js: string | null;
    css_minified: string | null;
    js_minified: string | null;
};

/** what a card adds to the page - its markup, styles and scripts */
export type EditorCardOutput = {
    html?: string | null;
    css?: string | null;
    js?: string | null;
    /** false: this card works without the `script` of its type, e.g. a gallery that is not enlarged */
    script?: false;
};

export type EditorCardRenderContext = {
    /** the prefix of the classes of the cards, set in the settings of the theme (`hs-` by default) */
    prefix: string;
    /** a class with the prefix - `className("rating")` gives `hs-rating` */
    className: (name: string) => string;
    /** html made of markdown, cleaned */
    markdown: (markdown: string) => string;
    /** text made safe for html and for handlebars - a value of a card is never a template */
    escape: (value: unknown) => string;
    /** a url that is safe to link to: http(s), mailto, tel or a path - else null */
    url: (value: unknown) => string | null;
    /** true the first time a key is asked for while one content is compiled - for a script all cards of a type share */
    once: (key: string) => boolean;
};

/** gives the css or js of a card for the prefix of the classes of the settings */
export type EditorCardAsset = (context: Pick<EditorCardRenderContext, "prefix" | "className">) => string;

export type EditorCardDefinition = {
    /** the type of the card in the stored blocks. an extension prefixes its code: `<extension code>/<name>` */
    type: EditorContent["type"];
    /** used for grouping editor cards */
    kind: "code" | "text" | "layout" | "element" | "visual" | "data";
    /**
     * a group of its own in the selection of cards instead of the one of its kind, e.g. the name of a theme - a term
     * of the backend, translated for the user. the cards of an extension that share it are offered together, after
     * the groups of the kinds
     */
    group?: string;
    /** a term of the backend, translated for the user */
    title: string;
    /** what it is for, a term of the backend as well */
    subtitle?: string;
    /**
     * a google material icon of the backend, shown in the selection of cards - the name of its file in
     * `static/assets/icons` without `.svg` (e.g. `view-column`). without, the icon of an extension
     */
    icon?: string;
    /**
     * html: it makes markup only, so it may be used for a description, a field of type editor or an email.
     * template: its markup holds handlebars expressions, rendered with the page or post - for their content only.
     * code: styles or scripts of a page, post or template
     */
    output: "html" | "template" | "code";
    /** only an administrator may write it - a member or an api key without admin rights is refused (code, templates) */
    trusted?: boolean;
    /** edited as a form of these fields - without, the card has an editor of its own in the backend (code, text) */
    field?: EditorCardField[];
    /**
     * css, or a function that gives it: the basic styles of the card - in the head of a page that shows a card of the
     * type, once however many there are, as long as the settings of the editor allow it (`default_styles`). for styles
     * that depend on the data, `css` of the output of `render`
     */
    style?: string | EditorCardAsset;
    /**
     * js, or a function that gives it: the script of the card - on a page that shows a card of the type, run once as a
     * module at its end. what a refresh or an async block brings later: `window.hubsome.on("render", …)`, or a listener
     * on the document. for a script that depends on the data, `js` of the output of `render`
     */
    script?: string | EditorCardAsset;
    /** the types of other cards whose styles and scripts it needs as well, as it uses their classes - e.g. `button` */
    include?: EditorContent["type"][];
    /** the data of the card is text for people as a whole (e.g. markdown) - translated along with the content */
    translate?: boolean;
    /**
     * what the card adds to the page. `data` is the parsed json of the card if it has fields, else its text - a field
     * of type editor in it is the html of its cards (already cleaned), or "" if it has none
     */
    render: (
        data: any,
        context: EditorCardRenderContext
    ) => EditorCardOutput | string | null | Promise<EditorCardOutput | string | null>;
    /** the extension that registered the card, null for the cards of hubsome */
    extension?: string | null;
};

/** a card as the editor of the backend gets it - without its render, the texts translated */
export type EditorCard = {
    type: EditorContent["type"];
    /** used for grouping editor cards */
    kind: EditorCardDefinition["kind"];
    /** the group it is offered in: its kind, or `group:<name>` for a group of its own (`EditorCardDefinition.group`) */
    group: string;
    /** the name of its group, translated - of its kind or its own */
    kind_title: string;
    title: string;
    subtitle: string | null;
    /** the markup of its icon (svg), null if there is none */
    icon: string | null;
    output: EditorCardDefinition["output"];
    field: EditorCardField[] | null;
    editable: boolean;
    /** it has a field of type editor - offered only where one more level may be nested */
    nested: boolean;
}

/** a text of a pattern - the same for everyone, or by the language of the backend (`{ en, de }`) */
export type EditorPatternText = string | Record<string, string>;

/** a ready-made group of cards an author puts in and changes - see editor/pattern.ts */
export type EditorPatternDefinition = {
    /** lowercase letters, digits and -, unique among the patterns of the theme or the extension */
    code: string;
    title: EditorPatternText;
    subtitle?: EditorPatternText;
    /** the name of an icon of the backend */
    icon?: string;
    /** the cards - the data of a card with fields as an object of their values, or as json */
    content: { type: string; data?: string | Record<string, unknown> }[];
};

/** a pattern as the editor of the backend gets it */
export type EditorPattern = {
    code: string;
    title: string;
    subtitle: string | null;
    icon: string | null;
    /** the types of all cards in it - offered only where the editor takes every one */
    card: string[];
    /** how many levels of cards it brings */
    depth: number;
    content: EditorContent[];
};

export type MermaidCDNURL = "https://cdn.jsdelivr.net/npm/mermaid@13/dist/mermaid.min.js";

export type SocketResponse<T = void> = {
    status: "success" | "error";
    uuid: UUID;
    data: T;
}

export type SocketResponseClientRefresh = SocketResponse<{
    html: string;
    css: string | null;
    js: string | null;
    url: string;
    query_selector: string;
    view_transition?: boolean;
}>

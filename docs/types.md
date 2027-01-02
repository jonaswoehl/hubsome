# Types

<!-- generated from the code of hubsome by docs/hooks.mjs - change hooks.json next to it or the code, not this file -->

The types of the package `@hubsome/types` that the [hooks](hooks.md) name in their signatures, and the types those refer to - each with its declaration as hubsome has it, the comments of its properties included. Import them in a theme or an extension with `import type { Article } from "@hubsome/types"`.

This document is generated from the code of hubsome with every release, so it always matches the version it ships with.

- **Raw, Insert and Update:** `<Name>Raw` is a row of the resource as the database holds it, `<Name>` the item as a hook returns it (usually with its links resolved), `<Name>Insert` what a `create` hook takes and `<Name>Update` what an `update` hook takes - which is the whole item, see [hooks.md](hooks.md).
- **ResourceUUID and ResourceIdentifier:** the uuid of an item, and the code of a resource (`page`, `article` or the code of a custom resource).

[A](#a) · [B](#b) · [C](#c) · [D](#d) · [E](#e) · [F](#f) · [G](#g) · [H](#h) · [I](#i) · [L](#l) · [M](#m) · [N](#n) · [O](#o) · [P](#p) · [R](#r) · [S](#s) · [T](#t) · [U](#u) · [V](#v) · [W](#w)

## A

### AiCallOptions

```ts
interface AiCallOptions {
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
```

- **Refers to:** [AiPurpose](#aipurpose), [ResourceUUID](#resourceuuid)
- **Used by:** [`ai/embed`](hooks.md#ai-embed)

### AiCapability

what a model of an ai instance is able to do - found by the connection test

```ts
type AiCapability = "tools" | "json_schema" | "vision" | "streaming" | "embedding";
```

### AiChatOptions

```ts
interface AiChatOptions extends AiCallOptions {
    tools?: AiTool[];
    tool_choice?: "auto" | "none" | "required" | { name: string };
    /** a json schema the answer has to follow - see `ai/structured` */
    json_schema?: { name: string; schema: Record<string, unknown> };
}
```

- **Refers to:** [AiCallOptions](#aicalloptions), [AiTool](#aitool)
- **Used by:** [`ai/chat`](hooks.md#ai-chat), [`ai/complete`](hooks.md#ai-complete), [`ai/structured`](hooks.md#ai-structured)

### AiChatResponse

```ts
interface AiChatResponse {
    message: AiMessage;
    tool_calls: AiToolCall[];
    finish_reason: string | null;
    usage: AiUsage | null;
    model: string | null;
    /** the code of the instance that answered */
    instance: string;
}
```

- **Refers to:** [AiMessage](#aimessage), [AiToolCall](#aitoolcall), [AiUsage](#aiusage)
- **Used by:** [`ai/chat`](hooks.md#ai-chat), [`ai/stream`](hooks.md#ai-stream)

### AiEmbedResponse

```ts
interface AiEmbedResponse {
    embedding: number[][];
    usage: AiUsage | null;
    model: string | null;
    instance: string;
}
```

- **Refers to:** [AiUsage](#aiusage)
- **Used by:** [`ai/embed`](hooks.md#ai-embed)

### AiInstance

```ts
interface AiInstance extends AiInstanceRaw {
    _resource: "ai_instance";
}
```

- **Refers to:** [AiInstanceRaw](#aiinstanceraw)
- **Used by:** [`ai_instance/create`](hooks.md#ai-instance-create), [`ai_instance/update`](hooks.md#ai-instance-update)

### AiInstanceConfig

what only one provider knows - everything every provider has is a column of its own

```ts
interface AiInstanceConfig {
    /** further headers, e.g. for a gateway */
    header: Record<string, string> | null;
    /** further options handed to the provider with every call, e.g. `{ "top_p": 0.9 }` */
    provider_option: Record<string, unknown> | null;
    /** the models the connection test found at the endpoint - offered for the model fields */
    model_available?: string[] | null;
}
```

### AiInstanceInsert

a property left out keeps its default

```ts
interface AiInstanceInsert extends Partial<AiInstanceWritable> {
    uuid?: AiInstance["uuid"];
    type: AiInstance["type"];
    code: AiInstance["code"];
    name: AiInstance["name"];
    created_by?: AiInstance["created_by"] | null | undefined;
}
```

- **Refers to:** [AiInstanceWritable](#aiinstancewritable), [AiInstance](#aiinstance)
- **Used by:** [`ai_instance/create`](hooks.md#ai-instance-create)

### AiInstancePublic

what anyone but the administration sees of an instance - without its key

```ts
interface AiInstancePublic {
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
```

- **Refers to:** [AiInstanceType](#aiinstancetype), [AiCapability](#aicapability), [AiPurpose](#aipurpose), [AiInstance](#aiinstance)
- **Used by:** [`ai/instance/get`](hooks.md#ai-instance-get), [`ai/instance/list`](hooks.md#ai-instance-list)

### AiInstanceRaw

```ts
interface AiInstanceRaw extends QueryResultRow, AiInstanceWritable {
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
```

- **Refers to:** [AiInstanceWritable](#aiinstancewritable), [ID](#id), [UUID](#uuid), [AiInstanceType](#aiinstancetype), [ResourceUUID](#resourceuuid)

### AiInstanceTestResult

what the connection test of an instance found

```ts
interface AiInstanceTestResult {
    ok: boolean;
    model: string[];
    capability: AiCapability[];
    duration_ms: number;
    error: string | null;
}
```

- **Refers to:** [AiCapability](#aicapability)
- **Used by:** [`ai_instance/test`](hooks.md#ai-instance-test)

### AiInstanceType

the providers an ai instance talks to - one adapter each

```ts
type AiInstanceType = "openai_compatible" | "anthropic" | "google";
```

### AiInstanceUpdate

a property left out keeps its value - `api_key: null` removes the key

```ts
interface AiInstanceUpdate extends Partial<AiInstanceWritable> {
    uuid: AiInstance["uuid"];
    type: AiInstance["type"];
    code: AiInstance["code"];
    name: AiInstance["name"];
    updated_by?: AiInstance["updated_by"] | null | undefined;
}
```

- **Refers to:** [AiInstanceWritable](#aiinstancewritable), [AiInstance](#aiinstance)
- **Used by:** [`ai_instance/update`](hooks.md#ai-instance-update)

### AiInstanceWritable

the columns of an instance that are written

```ts
interface AiInstanceWritable {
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
```

- **Refers to:** [AiCapability](#aicapability), [AiPurpose](#aipurpose), [ResourceUUID](#resourceuuid), [AiInstanceConfig](#aiinstanceconfig)

### AiMessage

```ts
interface AiMessage {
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
```

- **Refers to:** [AiToolCall](#aitoolcall), [AiInstanceType](#aiinstancetype)
- **Used by:** [`ai/chat`](hooks.md#ai-chat), [`ai/stream`](hooks.md#ai-stream)

### AiPurpose

what an ai instance is used for - the instance of a purpose is taken when a call names no instance

```ts
type AiPurpose = "default" | "seo" | "content" | "translate" | "media" | "assistant" | (string & {});
```

### AiStreamOptions

the options of a streamed chat - `on_text` gets every piece of the answer as it arrives

```ts
interface AiStreamOptions extends AiChatOptions {
    on_text?: (delta: string) => void;
}
```

- **Refers to:** [AiChatOptions](#aichatoptions)
- **Used by:** [`ai/stream`](hooks.md#ai-stream)

### AiTool

```ts
interface AiTool {
    name: string;
    description: string;
    /** a json schema of the arguments */
    parameters: Record<string, unknown>;
}
```

### AiToolActor

who a tool of the ai runs for - a user of the backend with the components of their role, or an api key

```ts
interface AiToolActor {
    kind: "user" | "api";
    uuid: ResourceUUID;
    /** whether the actor may act on a resource - by the components of the role or the permissions of the key */
    can: (resource: string, action: keyof APIConfigPermission) => boolean;
}
```

- **Refers to:** [ResourceUUID](#resourceuuid), [APIConfigPermission](#apiconfigpermission)

### AiToolCall

```ts
interface AiToolCall {
    id: string;
    name: string;
    /** the arguments as the model wrote them - parsed, or the raw text if it is no json */
    arguments: Record<string, unknown> | string;
}
```

### AiToolDefinition

a tool the assistant of the backend (and, with `mcp`, the mcp server) may call

```ts
interface AiToolDefinition {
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
```

- **Refers to:** [APIConfigPermission](#apiconfigpermission), [AiToolDescription](#aitooldescription), [AiToolActor](#aitoolactor)
- **Used by:** [`ai/tool/register`](hooks.md#ai-tool-register)

### AiToolDescription

a writing call for the person who confirms it, with the properties it sets apart from the sentence

```ts
interface AiToolDescription {
    /** one line, e.g. `change the page "about"` */
    text: string;
    /** the properties the call sets, each shown as a badge - `value` as it is shown, null for the name alone */
    change: { name: string; value: string | null }[] | null;
}
```

### AiUsage

```ts
interface AiUsage {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
}
```

### API

```ts
interface API extends APIRaw {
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
```

- **Refers to:** [APIRaw](#apiraw), [APIConfigPermission](#apiconfigpermission), [APIConfigProperty](#apiconfigproperty), [ResourceIdentifier](#resourceidentifier), [APIConfigResource](#apiconfigresource), [Article](#article), [Business](#business), [File](#file), [Member](#member), [Membership](#membership), [Page](#page), [Post](#post), [Role](#role), [User](#user), [APIToken](#apitoken)
- **Used by:** [`api/create`](hooks.md#api-create), [`api/update`](hooks.md#api-update), [`utility/filter-internal-property`](hooks.md#utility-filter-internal-property)

### APIConfigPermission

```ts
interface APIConfigPermission {
    create: boolean;
    read: boolean;
    update: boolean;
    delete: boolean;
}
```

### APIConfigProperty

controls which properties of a resource are part of an api response - `exclude`: the listed keys are removed on every level, including nested resources - `include`: only the listed keys of the returned resources are kept, the values of these keys are returned as a whole

```ts
interface APIConfigProperty {
    mode: "include" | "exclude";
    key: string[] | null;
}
```

### APIConfigResource

```ts
interface APIConfigResource {
    active: boolean;
    filter: {
        query: string | null;
    };
    property: APIConfigResourceProperty;
    permission: APIConfigPermission;
}
```

- **Refers to:** [APIConfigResourceProperty](#apiconfigresourceproperty), [APIConfigPermission](#apiconfigpermission)

### APIConfigResourceProperty

property settings of a single resource or custom endpoint - without a mode the global setting in `config.property` applies - with a mode it replaces the global setting for this resource

```ts
interface APIConfigResourceProperty {
    mode: APIConfigProperty["mode"] | null;
    key: APIConfigProperty["key"];
}
```

- **Refers to:** [APIConfigProperty](#apiconfigproperty)

### APIInsert

```ts
interface APIInsert {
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
```

- **Refers to:** [API](#api)
- **Used by:** [`api/create`](hooks.md#api-create)

### APIRaw

```ts
interface APIRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceIdentifier](#resourceidentifier), [ResourceUUID](#resourceuuid), [API](#api)

### APIToken

an access token of an api as it is handed around - without the token, which is only stored as its hash and shown once, when it is created (`token/access/create`). the `hint` tells them apart

```ts
type APIToken = Omit<Token, "token">;
```

- **Refers to:** [Token](#token)
- **Used by:** [`token/access/create`](hooks.md#token-access-create), [`token/access/get-by-resource`](hooks.md#token-access-get-by-resource), [`token/access/verify`](hooks.md#token-access-verify)

### APIUpdate

```ts
interface APIUpdate {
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
```

- **Refers to:** [API](#api), [UUID](#uuid)
- **Used by:** [`api/update`](hooks.md#api-update)

### AppConfig

```ts
interface AppConfig {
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
```

### Article

```ts
interface Article extends ArticleRaw {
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
```

- **Refers to:** [ArticleRaw](#articleraw), [Field](#field), [Tag](#tag)
- **Used by:** [`article/create`](hooks.md#article-create), [`article/delete`](hooks.md#article-delete), [`article/update`](hooks.md#article-update), [`cart/add-article`](hooks.md#cart-add-article), [`cart/delete-article`](hooks.md#cart-delete-article), [`cart/remove-article`](hooks.md#cart-remove-article), [`cart/set-amount`](hooks.md#cart-set-amount), [`cart/set-article`](hooks.md#cart-set-article), [`order/create`](hooks.md#order-create), [`order/update`](hooks.md#order-update)

### ArticleInsert

```ts
interface ArticleInsert {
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
```

- **Refers to:** [Article](#article), [EditorContentWritten](#editorcontentwritten)
- **Used by:** [`article/create`](hooks.md#article-create)

### ArticleRaw

```ts
interface ArticleRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [Slug](#slug), [ResourceUUID](#resourceuuid), [EditorContent](#editorcontent)

### ArticleUpdate

```ts
interface ArticleUpdate {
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
```

- **Refers to:** [Article](#article), [EditorContentWritten](#editorcontentwritten), [ResourceUUID](#resourceuuid)
- **Used by:** [`article/update`](hooks.md#article-update)

## B

### BackgroundJob

a background job, as it was started

```ts
interface BackgroundJob {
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
```

- **Refers to:** [ResourceUUID](#resourceuuid), [BackgroundJobStatus](#backgroundjobstatus)
- **Used by:** [`background_job/cancel`](hooks.md#background-job-cancel), [`background_job/list`](hooks.md#background-job-list), [`background_job/resume`](hooks.md#background-job-resume), [`background_job/retry`](hooks.md#background-job-retry), [`background_job/start`](hooks.md#background-job-start)

### BackgroundJobDetail

a background job with what its tasks gave

```ts
interface BackgroundJobDetail extends BackgroundJob {
    /** the errors of the first tasks that failed */
    task_error: string[];
    /** what the tasks gave, without those that gave nothing */
    result: any[];
}
```

- **Refers to:** [BackgroundJob](#backgroundjob)
- **Used by:** [`background_job/get`](hooks.md#background-job-get)

### BackgroundJobFilter

```ts
interface BackgroundJobFilter {
    /** null for the background jobs of hubsome */
    extension?: string | null;
    code?: string;
    created_by?: ResourceUUID;
    status?: BackgroundJobStatus[];
    /** 50 by default, the newest first */
    limit?: number;
}
```

- **Refers to:** [ResourceUUID](#resourceuuid), [BackgroundJobStatus](#backgroundjobstatus)
- **Used by:** [`background_job/list`](hooks.md#background-job-list)

### BackgroundJobStatus

`queued` waits for its lane, `paused` for somebody who has it go on - e.g. once the budget of the ai is raised

```ts
type BackgroundJobStatus = "queued" | "running" | "paused" | "done" | "failed" | "cancelled";
```

### Backup

```ts
interface Backup extends BackupRaw {
    _resource: "backup";
}
```

- **Refers to:** [BackupRaw](#backupraw)
- **Used by:** [`backup/create`](hooks.md#backup-create)

### BackupDataset

```ts
interface BackupDataset {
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
```

- **Refers to:** [AppConfig](#appconfig), [BackupKeyWrapped](#backupkeywrapped), [ResourceIdentifier](#resourceidentifier), [APIRaw](#apiraw), [ArticleRaw](#articleraw), [BackupRaw](#backupraw), [BusinessRaw](#businessraw), [CartRaw](#cartraw), [CollectionRaw](#collectionraw), [ComponentRaw](#componentraw), [CookieRaw](#cookieraw), [CountryRaw](#countryraw), [CurrencyRaw](#currencyraw), [EventRaw](#eventraw), [ExtensionRaw](#extensionraw), [FieldRaw](#fieldraw), [FileRaw](#fileraw), [GenderRaw](#genderraw), [GlobalRaw](#globalraw), [GuestRaw](#guestraw), [LocaleRaw](#localeraw), [MailboxRaw](#mailboxraw), [MemberRaw](#memberraw), [MembershipRaw](#membershipraw), [NavigationRaw](#navigationraw), [OrderRaw](#orderraw), [PageRaw](#pageraw), [PaymentRaw](#paymentraw), [PaymentMethodRaw](#paymentmethodraw), [PolicyRaw](#policyraw), [PostRaw](#postraw), [PromotionRaw](#promotionraw), [ResourceRaw](#resourceraw), [ResourceHasResourceRaw](#resourcehasresourceraw), [RoleRaw](#roleraw), [ScriptRaw](#scriptraw), [SectionRaw](#sectionraw), [SettingRaw](#settingraw), [ShareRaw](#shareraw), [TagRaw](#tagraw), [TaxRateRaw](#taxrateraw), [TemplateRaw](#templateraw), [ThemeRaw](#themeraw), [TokenRaw](#tokenraw), [UnitRaw](#unitraw), [UserRaw](#userraw), [VoucherRaw](#voucherraw)
- **Used by:** [`backup/restore`](hooks.md#backup-restore)

### BackupInsert

```ts
interface BackupInsert {
    uuid?: Backup["uuid"];
    file_uuid: Backup["file_uuid"];
    name: Backup["name"];
    resource?: Backup["resource"];
    created_by?: Backup["created_by"] | null | undefined;
}
```

- **Refers to:** [Backup](#backup)
- **Used by:** [`backup/create`](hooks.md#backup-create)

### BackupKeyWrapped

keys of the keyring, encrypted with a passphrase - see `wrapKeys`

```ts
interface BackupKeyWrapped {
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
```

### BackupRaw

```ts
interface BackupRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid), [ResourceIdentifier](#resourceidentifier)

### BackupRun

how a run of the backups ended

```ts
interface BackupRun {
    at: string;
    status: "success" | "error";
    error: string | null;
}
```

- **Used by:** [`backup/run`](hooks.md#backup-run)

### BackupTarget

```ts
type BackupTarget = BackupTargetS3 | BackupTargetGoogleDrive | BackupTargetFtp;
```

- **Refers to:** [BackupTargetS3](#backuptargets3), [BackupTargetGoogleDrive](#backuptargetgoogledrive), [BackupTargetFtp](#backuptargetftp)

### BackupTargetFtp

a directory of a server over FTP (with or without TLS) or SFTP (SSH). `password` and `private_key` are stored encrypted

```ts
interface BackupTargetFtp extends BackupTargetShared {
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
```

### BackupTargetGoogleDrive

a folder of Google Drive - of a Google account (`refresh_token`), or shared with a service account

```ts
interface BackupTargetGoogleDrive extends BackupTargetShared {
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
```

### BackupTargetS3

a bucket of S3 or of a storage with the same api. `secret_key` is stored encrypted

```ts
interface BackupTargetS3 extends BackupTargetShared {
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
```

### BrowserScreenshotOptions

```ts
type BrowserScreenshotOptions = {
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
```

- **Used by:** [`browser/screenshot`](hooks.md#browser-screenshot)

### Business

```ts
interface Business extends BusinessRaw {
    country?: Country;
    order?: Order[] | null;
    api?: API[] | null;
    field?: Field[] | null;
    tag?: Tag[] | null;
    _resource: "business";
}
```

- **Refers to:** [BusinessRaw](#businessraw), [Country](#country), [Order](#order), [API](#api), [Field](#field), [Tag](#tag)
- **Used by:** [`business/create`](hooks.md#business-create), [`business/delete`](hooks.md#business-delete), [`business/update`](hooks.md#business-update), [`policy/verify`](hooks.md#policy-verify)

### BusinessInsert

```ts
interface BusinessInsert {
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
```

- **Refers to:** [Business](#business)
- **Used by:** [`business/create`](hooks.md#business-create)

### BusinessRaw

```ts
interface BusinessRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [Slug](#slug), [ResourceUUID](#resourceuuid)

### BusinessUpdate

```ts
interface BusinessUpdate {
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
```

- **Refers to:** [Business](#business), [ResourceUUID](#resourceuuid), [ResourceFieldUpdate](#resourcefieldupdate)
- **Used by:** [`business/update`](hooks.md#business-update)

## C

### Cart

```ts
interface Cart extends CartRaw {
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
```

- **Refers to:** [CartRaw](#cartraw), [SessionIssuerResourceFrontend](#sessionissuerresourcefrontend), [CartTotal](#carttotal), [Currency](#currency), [CartArticle](#cartarticle), [CartVoucher](#cartvoucher)
- **Used by:** [`cart/add-article`](hooks.md#cart-add-article), [`cart/clear`](hooks.md#cart-clear), [`cart/create`](hooks.md#cart-create), [`cart/delete`](hooks.md#cart-delete), [`cart/delete-article`](hooks.md#cart-delete-article), [`cart/get`](hooks.md#cart-get), [`cart/get-by-owner`](hooks.md#cart-get-by-owner), [`cart/initialize`](hooks.md#cart-initialize), [`cart/remove-article`](hooks.md#cart-remove-article), [`cart/set-amount`](hooks.md#cart-set-amount), [`cart/set-voucher`](hooks.md#cart-set-voucher)

### CartArticle

```ts
type CartArticle = Article & CartArticleExtendingData;
```

- **Refers to:** [Article](#article), [CartArticleExtendingData](#cartarticleextendingdata)

### CartArticleExtendingData

```ts
interface CartArticleExtendingData {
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
```

- **Refers to:** [CartDiscount](#cartdiscount), [OrderArticleSnapshot](#orderarticlesnapshot)

### CartDiscount

an amount a voucher takes off - net, and gross as the buyer sees it

```ts
interface CartDiscount {
    net: number;
    gross: number;
}
```

### CartInsert

```ts
interface CartInsert {
    uuid?: Cart["uuid"];
    identifier?: Cart["identifier"] | undefined;
    resource: Cart["resource"];
    resource_uuid: Cart["resource_uuid"];
}
```

- **Refers to:** [Cart](#cart)
- **Used by:** [`cart/create`](hooks.md#cart-create)

### CartLine

a line of a cart as `cart/set-article` takes it: the article and what is set for it - a value that is 0 or empty is ignored

```ts
interface CartLine {
    uuid: ResourceUUID;
    /** the units of the line, 1 by default */
    amount?: number;
    comment?: string;
    /** another net price of a unit than the one of the article */
    price_sales?: number;
}
```

- **Refers to:** [ResourceUUID](#resourceuuid)
- **Used by:** [`cart/set-article`](hooks.md#cart-set-article)

### CartRaw

```ts
interface CartRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceIdentifier](#resourceidentifier), [ResourceUUID](#resourceuuid)

### CartTotal

```ts
interface CartTotal {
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
```

- **Refers to:** [CartDiscount](#cartdiscount)

### CartVoucher

the voucher of a cart, as a theme reads it - without what only the backend needs

```ts
interface CartVoucher {
    uuid: ResourceUUID;
    code: string;
    type: VoucherType | string;
    value: number;
    duration: VoucherDuration;
}
```

- **Refers to:** [ResourceUUID](#resourceuuid), [VoucherType](#vouchertype), [VoucherDuration](#voucherduration)

### Collection

```ts
interface Collection extends CollectionRaw {
    policy?: Policy[];
    _resource: "collection";
}
```

- **Refers to:** [CollectionRaw](#collectionraw), [Policy](#policy)
- **Used by:** [`collection/create`](hooks.md#collection-create), [`collection/update`](hooks.md#collection-update)

### CollectionInsert

```ts
interface CollectionInsert {
    uuid?: Collection["uuid"];
    slug: Collection["slug"];
    type: Collection["type"];
    published?: Collection["published"];
    created_by?: Collection["created_by"] | null | undefined;
}
```

- **Refers to:** [Collection](#collection)
- **Used by:** [`collection/create`](hooks.md#collection-create)

### CollectionRaw

```ts
interface CollectionRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [Slug](#slug), [ResourceUUID](#resourceuuid)

### CollectionUpdate

```ts
interface CollectionUpdate {
    uuid: Collection["uuid"];
    slug: Collection["slug"];
    type: Collection["type"];
    published?: Collection["published"];
    updated_by?: Collection["updated_by"] | null | undefined;
    policy?: ResourceUUID[];
}
```

- **Refers to:** [Collection](#collection), [ResourceUUID](#resourceuuid)
- **Used by:** [`collection/update`](hooks.md#collection-update)

### Component

```ts
interface Component extends ComponentRaw {
    _resource: "component";
    /**
     * only on the components of a role: what the role may do with the resources of the component - null: everything.
     * kept with the link between the role and the component
     */
    permission?: APIConfigPermission | null;
}
```

- **Refers to:** [ComponentRaw](#componentraw), [APIConfigPermission](#apiconfigpermission)

### ComponentRaw

```ts
interface ComponentRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ComponentType](#componenttype), [ResourceUUID](#resourceuuid)

### ComponentType

```ts
type ComponentType = "content" | "profile" | "sales";
```

### ConsentBannerPosition

```ts
type ConsentBannerPosition = "bottom" | "center";
```

### Cookie

```ts
interface Cookie extends CookieRaw {
    _resource: "cookie";
}
```

- **Refers to:** [CookieRaw](#cookieraw)
- **Used by:** [`cookie/create`](hooks.md#cookie-create), [`cookie/update`](hooks.md#cookie-update)

### CookieInsert

```ts
interface CookieInsert {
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
```

- **Refers to:** [Cookie](#cookie), [EditorContentWritten](#editorcontentwritten)
- **Used by:** [`cookie/create`](hooks.md#cookie-create)

### CookieRaw

```ts
interface CookieRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [EditorContent](#editorcontent), [ResourceUUID](#resourceuuid)

### CookieUpdate

```ts
interface CookieUpdate {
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
```

- **Refers to:** [Cookie](#cookie), [EditorContentWritten](#editorcontentwritten)
- **Used by:** [`cookie/update`](hooks.md#cookie-update)

### CoreResource

all resources that have a dedicated database table

```ts
type CoreResource = ResourceTable | "ai_chat" | "migration" | "schedule_job" | "background_job" | "background_task" | "member_access" | "resource_has_resource" | "setting";
```

- **Refers to:** [ResourceTable](#resourcetable)

### Country

```ts
interface Country extends CountryRaw {
    _resource: "country";
    currency: Currency;
    locale_region: string;
}
```

- **Refers to:** [CountryRaw](#countryraw), [Currency](#currency)
- **Used by:** [`country/create`](hooks.md#country-create), [`country/update`](hooks.md#country-update)

### CountryInsert

```ts
interface CountryInsert {
    uuid?: Country["uuid"];
    name: Country["name"];
    language: Country["language"];
    continent: Country["continent"];
    locale: Country["locale"];
    iso_code_a2: Country["iso_code_a2"];
    iso_code_a3: Country["iso_code_a3"];
    currency_uuid?: Country["currency_uuid"];
}
```

- **Refers to:** [Country](#country)
- **Used by:** [`country/create`](hooks.md#country-create)

### CountryRaw

```ts
interface CountryRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid)

### CountryUpdate

```ts
interface CountryUpdate {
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
```

- **Refers to:** [Country](#country)
- **Used by:** [`country/update`](hooks.md#country-update)

### Currency

```ts
interface Currency extends CurrencyRaw {
    _resource: "currency";
}
```

- **Refers to:** [CurrencyRaw](#currencyraw)
- **Used by:** [`currency/create`](hooks.md#currency-create), [`currency/update`](hooks.md#currency-update)

### CurrencyInsert

```ts
interface CurrencyInsert {
    uuid?: Currency["uuid"];
    name: Currency["name"];
    /** three letters after ISO 4217, stored in lower case (e. g. `eur`) */
    iso_code: Currency["iso_code"];
    symbol: Currency["symbol"];
    created_by?: ResourceUUID | null | undefined;
}
```

- **Refers to:** [Currency](#currency), [ResourceUUID](#resourceuuid)
- **Used by:** [`currency/create`](hooks.md#currency-create)

### CurrencyRaw

```ts
interface CurrencyRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid)

### CurrencyUpdate

```ts
interface CurrencyUpdate {
    uuid: Currency["uuid"];
    name: Currency["name"];
    /** three letters after ISO 4217, stored in lower case (e. g. `eur`) */
    iso_code: Currency["iso_code"];
    symbol: Currency["symbol"];
    updated_by?: Currency["updated_by"] | null | undefined;
}
```

- **Refers to:** [Currency](#currency)
- **Used by:** [`currency/update`](hooks.md#currency-update)

## D

### DirectoryMedia

```ts
interface DirectoryMedia {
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
```

- **Refers to:** [UUID](#uuid), [ResourceIdentifier](#resourceidentifier), [ResourceUUID](#resourceuuid)
- **Used by:** [`file/media/create-directory`](hooks.md#file-media-create-directory)

## E

### EditorCardTypeNative

the cards hubsome brings - an extension adds its own as `<extension code>/<name>`, see `EditorCardDefinition`

```ts
type EditorCardTypeNative =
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
```

### EditorContent

```ts
type EditorContent = {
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
```

- **Refers to:** [EditorCardTypeNative](#editorcardtypenative)

### EditorContentAsset

the css and js of a content - minified null where it can not be

```ts
type EditorContentAsset = {
    css: string | null;
    js: string | null;
    css_minified: string | null;
    js_minified: string | null;
};
```

### EditorContentWritten

what a column of editor blocks takes on write - the blocks, or html as one html block

```ts
type EditorContentWritten = string | null;
```

### EditorPatternDefinition

a ready-made group of cards an author puts in and changes - see editor/pattern.ts

```ts
type EditorPatternDefinition = {
    /** lowercase letters, digits and -, unique among the patterns of the theme or the extension */
    code: string;
    title: EditorPatternText;
    subtitle?: EditorPatternText;
    /** the name of an icon of the backend */
    icon?: string;
    /** the cards - the data of a card with fields as an object of their values, or as json */
    content: { type: string; data?: string | Record<string, unknown> }[];
};
```

- **Refers to:** [EditorPatternText](#editorpatterntext)

### EditorPatternText

a text of a pattern - the same for everyone, or by the language of the backend (`{ en, de }`)

```ts
type EditorPatternText = string | Record<string, string>;
```

### Environment

```ts
type Environment = "frontend" | "backend" | "api";
```

- **Used by:** [`session/signin/code`](hooks.md#session-signin-code), [`session/signin/request`](hooks.md#session-signin-request), [`password/reset/request`](hooks.md#password-reset-request)

### Event

```ts
interface Event extends EventRaw {
    _resource: "event";
}
```

- **Refers to:** [EventRaw](#eventraw)
- **Used by:** [`event/create`](hooks.md#event-create), [`event/get-by-resource`](hooks.md#event-get-by-resource), [`event/update`](hooks.md#event-update)

### EventFilter

```ts
interface EventFilter {
    source?: Event["source"];
    event?: Event["event"] | Event["event"][];
    /** the newest ones first, at most this many */
    limit?: number;
}
```

- **Refers to:** [Event](#event)
- **Used by:** [`event/get-by-resource`](hooks.md#event-get-by-resource)

### EventHookOptions

the options of a hook that records an event

```ts
interface EventHookOptions {
    event?: EventOption;
    /** writes as the system in a listener that runs under the member access rules (`member_access.enforce` of its
     * extension) - recorded in the event as `data.as` */
    as?: "system";
}
```

- **Refers to:** [EventOption](#eventoption)
- **Used by:** [`shared/create`](hooks.md#shared-create), [`shared/delete`](hooks.md#shared-delete), [`shared/initialize`](hooks.md#shared-initialize), [`shared/patch`](hooks.md#shared-patch), [`shared/update`](hooks.md#shared-update), [`share/create`](hooks.md#share-create), [`share/delete`](hooks.md#share-delete), [`share/delete-by-resource`](hooks.md#share-delete-by-resource), [`share/update`](hooks.md#share-update), [`token/delete`](hooks.md#token-delete), [`token/generic/create`](hooks.md#token-generic-create)

### EventInsert

```ts
interface EventInsert {
    uuid?: Event["uuid"];
    resource: Event["resource"];
    resource_uuid: Event["resource_uuid"];
    event: Event["event"];
    /** defaults to `core` */
    source?: Event["source"];
    data?: Event["data"];
    created_by?: Event["created_by"];
}
```

- **Refers to:** [Event](#event)
- **Used by:** [`event/create`](hooks.md#event-create)

### EventOption

handed to the hooks that record an event on their own (`shared/*`, `share/*`, `file/media/*`) - `false` records nothing, e.g. for a write that is part of another one already recorded - an object adjusts the event hubsome records: `data` is merged into the one of hubsome, `event` replaces its type - which then belongs to the extension named in `source`

```ts
type EventOption =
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
```

- **Refers to:** [ResourceUUID](#resourceuuid)
- **Used by:** [`file/media/create-file`](hooks.md#file-media-create-file), [`file/media/delete-for-resource`](hooks.md#file-media-delete-for-resource), [`field/multi-media/create`](hooks.md#field-multi-media-create)

### EventRaw

```ts
interface EventRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceIdentifier](#resourceidentifier), [ResourceUUID](#resourceuuid), [EventTypeCore](#eventtypecore), [EventSource](#eventsource), [IssuerResource](#issuerresource)

### EventSource

who an event type belongs to: `core` for the ones of hubsome (`EventTypeCore`), otherwise the code of the extension that recorded it. the type of an event is only unique together with its source, so two extensions may both record a `lock` without getting into each others way

```ts
type EventSource = "core" | (string & {});
```

- **Used by:** [`event/delete`](hooks.md#event-delete), [`event/delete-by-resource`](hooks.md#event-delete-by-resource), [`event/update`](hooks.md#event-update)

### EventTypeCore

the events hubsome records on its own when the matching hook is called

```ts
type EventTypeCore =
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
```

### EventUpdate

```ts
interface EventUpdate {
    event?: Event["event"];
    /** replaces the data of the event as a whole */
    data?: Event["data"];
}
```

- **Refers to:** [Event](#event)
- **Used by:** [`event/update`](hooks.md#event-update)

### ExtensionConfig

the config.json of an extension - its schema is `extensionConfigSchema` (scripts/extension/config-schema.ts)

```ts
interface ExtensionConfig {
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
```

- **Refers to:** [ExtensionConfigApiEndpointDefinition](#extensionconfigapiendpointdefinition), [ExtensionConfigApiExtendDefinition](#extensionconfigapiextenddefinition)

### ExtensionConfigApiEndpointDefinition

```ts
interface ExtensionConfigApiEndpointDefinition {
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
```

- **Refers to:** [HTTPMethod](#httpmethod)

### ExtensionConfigApiExtendDefinition

what an extension adds to the API answer of an item of a resource, see `setting.core.api.extend`

```ts
interface ExtensionConfigApiExtendDefinition {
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
```

### ExtensionRaw

```ts
interface ExtensionRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [ResourceUUID](#resourceuuid), [ExtensionConfig](#extensionconfig)

## F

### Field

```ts
interface Field extends FieldRaw {
    _resource: "field";
}
```

- **Refers to:** [FieldRaw](#fieldraw)
- **Used by:** [`field/create`](hooks.md#field-create), [`field/initialize`](hooks.md#field-initialize), [`field/update`](hooks.md#field-update)

### FieldInsert

```ts
interface FieldInsert {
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
```

- **Refers to:** [Field](#field)
- **Used by:** [`field/create`](hooks.md#field-create), [`field/initialize`](hooks.md#field-initialize), [`resource/initialize`](hooks.md#resource-initialize)

### FieldOnDelete

```ts
type FieldOnDelete = "cascade" | "nullify" | "restrict";
```

### FieldRaw

```ts
interface FieldRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceIdentifier](#resourceidentifier), [CoreResource](#coreresource), [FieldOnDelete](#fieldondelete), [ResourceUUID](#resourceuuid)

### FieldUpdate

```ts
interface FieldUpdate {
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
```

- **Refers to:** [Field](#field)
- **Used by:** [`field/update`](hooks.md#field-update)

### File

```ts
interface File extends FileRaw {
    field: Field[] | null;
    _resource: "file";
    content: File[] | null;
    version: File[] | null;
}
```

- **Refers to:** [FileRaw](#fileraw), [Field](#field)
- **Used by:** [`file/file/create-directory`](hooks.md#file-file-create-directory), [`file/file/create-file`](hooks.md#file-file-create-file), [`file/media/create-directory`](hooks.md#file-media-create-directory), [`file/media/get`](hooks.md#file-media-get), [`file/media/get-for-resource`](hooks.md#file-media-get-for-resource), [`file/shared/move`](hooks.md#file-shared-move), [`file/shared/replace`](hooks.md#file-shared-replace), [`file/shared/update`](hooks.md#file-shared-update)

### FileInsert

```ts
interface FileInsert {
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
```

- **Refers to:** [FileRaw](#fileraw), [File](#file)
- **Used by:** [`file/file/create-directory`](hooks.md#file-file-create-directory), [`file/file/create-file`](hooks.md#file-file-create-file)

### FileMedia

```ts
interface FileMedia {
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
```

- **Refers to:** [UUID](#uuid), [MediaType](#mediatype), [ResourceIdentifier](#resourceidentifier), [ResourceUUID](#resourceuuid)
- **Used by:** [`file/media/create-file`](hooks.md#file-media-create-file)

### FileRaw

```ts
interface FileRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid)

### FileReplace

```ts
interface FileReplace {
    uuid: File["uuid"];
    path: File["path"];
    name: File["name"];
    extension: File["extension"];
    kind: File["kind"];
    config?: File["config"];
    updated_by: ResourceUUID;
}
```

- **Refers to:** [File](#file), [ResourceUUID](#resourceuuid)
- **Used by:** [`file/shared/replace`](hooks.md#file-shared-replace)

### FileUpdate

```ts
interface FileUpdate {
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
```

- **Refers to:** [File](#file), [ResourceUUID](#resourceuuid)
- **Used by:** [`file/shared/update`](hooks.md#file-shared-update)

## G

### Gender

```ts
interface Gender extends GenderRaw {
    _resource: "gender";
}
```

- **Refers to:** [GenderRaw](#genderraw)

### GenderRaw

```ts
interface GenderRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    code: string;
    name: string;
    salutation_formal: string;
    salutation_informal: string;
    created_by: ResourceIdentifier;
}
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceIdentifier](#resourceidentifier)

### Global

```ts
interface Global extends GlobalRaw {
    _resource: "global";
}
```

- **Refers to:** [GlobalRaw](#globalraw)
- **Used by:** [`global/create`](hooks.md#global-create), [`global/update`](hooks.md#global-update)

### GlobalInsert

```ts
interface GlobalInsert {
    uuid?: Global["uuid"];
    code: Global["code"];
    value?: Global["value"];
    name?: Global["name"];
    description?: Global["description"];
    localize?: Global["localize"];
    encrypt?: Global["encrypt"];
    created_by?: Global["created_by"] | null | undefined;
}
```

- **Refers to:** [Global](#global)
- **Used by:** [`global/create`](hooks.md#global-create)

### GlobalRaw

```ts
interface GlobalRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid)

### GlobalUpdate

```ts
interface GlobalUpdate {
    uuid: Global["uuid"];
    code: Global["code"];
    value?: Global["value"];
    name?: Global["name"];
    description?: Global["description"];
    localize?: Global["localize"];
    encrypt?: Global["encrypt"];
    updated_by?: Global["updated_by"] | null | undefined;
}
```

- **Refers to:** [Global](#global)
- **Used by:** [`global/update`](hooks.md#global-update)

### Guest

```ts
interface Guest extends GuestRaw {
    _resource: "guest";
}
```

- **Refers to:** [GuestRaw](#guestraw)

### GuestRaw

```ts
interface GuestRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [ResourceUUID](#resourceuuid), [SessionId](#sessionid)

## H

### HTTPMethod

```ts
type HTTPMethod = "get" | "post" | "put" | "patch" | "delete";
```

## I

### ID

```ts
type ID = number;
```

### InitializeMode

how `…/initialize` treats an item that exists: `sync` writes what the extension delivers on every call, `merge` keeps what was changed in the backend - property by property, the backend offers the version of the extension instead

```ts
type InitializeMode = "sync" | "merge";
```

### InitializeOptions

```ts
interface InitializeOptions {
    /** defaults to `sync` */
    mode?: InitializeMode;
}
```

- **Refers to:** [InitializeMode](#initializemode)
- **Used by:** [`page/initialize`](hooks.md#page-initialize), [`navigation/initialize`](hooks.md#navigation-initialize)

### Invoice

```ts
interface Invoice extends InvoiceRaw {
    _resource: "invoice";
}
```

- **Refers to:** [InvoiceRaw](#invoiceraw)
- **Used by:** [`order/invoice/cancel`](hooks.md#order-invoice-cancel), [`order/invoice/create`](hooks.md#order-invoice-create)

### InvoiceAddress

a postal address as it is printed on an invoice - the country by its name

```ts
interface InvoiceAddress {
    name: string | null;
    street: string | null;
    street_number: string | null;
    postal_code: string | null;
    city: string | null;
    country: string | null;
}
```

### InvoiceData

what an invoice says - kept as it was when the invoice was made, whatever changes later

```ts
interface InvoiceData {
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
```

- **Refers to:** [InvoiceSeller](#invoiceseller), [InvoiceAddress](#invoiceaddress), [ResourceUUID](#resourceuuid), [OrderTaxItem](#ordertaxitem)

### InvoicePaymentMethodConfig

```ts
interface InvoicePaymentMethodConfig {
    payment_period: number;
    sconto: number;
    limit: number;
}
```

### InvoiceRaw

```ts
interface InvoiceRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [ResourceUUID](#resourceuuid), [InvoiceType](#invoicetype), [InvoiceData](#invoicedata)

### InvoiceSeller

who writes an invoice, as it is printed on it - the business of the invoices (`setting.core.invoice.business`)

```ts
interface InvoiceSeller extends InvoiceAddress {
    tax_number: string | null;
    vat_id: string | null;
    email: string | null;
    phone: string | null;
    bank_holder: string | null;
    bank_iban: string | null;
    bank_bic: string | null;
}
```

- **Refers to:** [InvoiceAddress](#invoiceaddress)

### InvoiceType

```ts
type InvoiceType = "invoice" | "cancellation";
```

### IssuerResource

what kind of resource created or changed a record (or triggered an event) - stored next to its identifier in the column `created_by_resource` / `updated_by_resource` - user: a user of the backend - member: a member of the frontend - the code of a custom resource built on the member template (e.g. "customer"), whose records sign in to the frontend like members do - the table the identifier is found in - extension: an extension, named by its code or uuid - api: an api access - system: hubsome itself, named by a fixed identifier (e.g. "setup")

```ts
type IssuerResource = "user" | "member" | "extension" | "api" | "system" | (string & {});
```

## L

### LinkageClient

```ts
interface LinkageClient extends LinkageClientRaw {
    api: API;
}
```

- **Refers to:** [LinkageClientRaw](#linkageclientraw), [API](#api)

### LinkageClientRaw

```ts
interface LinkageClientRaw {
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
```

- **Refers to:** [ResourceUUID](#resourceuuid)

### LinkageClientTokenCreated

a token `setting/core/update-linkage` created for a client - the one time it is in plain text

```ts
interface LinkageClientTokenCreated {
    domain: string;
    token_uuid: ResourceUUID;
    token: string;
}
```

- **Refers to:** [ResourceUUID](#resourceuuid)
- **Used by:** [`setting/core/update-linkage`](hooks.md#setting-core-update-linkage)

### LinkageServer

```ts
interface LinkageServer {
    domain: string;
    token: string;
    overwrite: boolean;
    active: boolean;
}
```

### LocaleInitializeData

the translations of one term of a record. the term is the text in the default locale exactly as it stands in the field (for a plain text field: the whole value)

```ts
type LocaleInitializeData = {
    /** null (or left out) for a term of the user interface, the kind the `localize` helper looks up */
    resource?: ResourceIdentifier | null;
    resource_uuid?: ResourceUUID | null;
    /** the field the term was found in */
    resource_property?: string | null;
    term: string;
    /** the term per locale, e.g. `{ en: "Breakfast" }` - the default locale is the term itself */
    translation: Record<string, string | null>;
};
```

- **Refers to:** [ResourceIdentifier](#resourceidentifier), [ResourceUUID](#resourceuuid)
- **Used by:** [`locale/initialize`](hooks.md#locale-initialize)

### LocaleRaw

```ts
interface LocaleRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    resource_property: string;
    updated_at: Date | null;
    updated_by: ResourceUUID;
}
```

- **Refers to:** [ID](#id), [ResourceUUID](#resourceuuid), [ResourceIdentifier](#resourceidentifier)

### LocaleUpdateData

```ts
type LocaleUpdateData = {
    uuid: ResourceUUID;
    locale: string;
    /** null removes the translation */
    value: string | null;
};
```

- **Refers to:** [ResourceUUID](#resourceuuid)
- **Used by:** [`locale/update`](hooks.md#locale-update)

## M

### Mailbox

```ts
interface Mailbox extends MailboxRaw {
    _resource: "mailbox";
}
```

- **Refers to:** [MailboxRaw](#mailboxraw)
- **Used by:** [`mailbox/create`](hooks.md#mailbox-create), [`mailbox/update`](hooks.md#mailbox-update)

### MailboxInsert

```ts
interface MailboxInsert {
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
```

- **Refers to:** [Mailbox](#mailbox)
- **Used by:** [`mailbox/create`](hooks.md#mailbox-create)

### MailboxRaw

```ts
interface MailboxRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid)

### MailboxUpdate

```ts
interface MailboxUpdate {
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
```

- **Refers to:** [Mailbox](#mailbox)
- **Used by:** [`mailbox/update`](hooks.md#mailbox-update)

### MediaType

a type of media: `avatar`, `cover` and `custom` of an item, `favicon` and `banner` of the website, `thumbnail` of a file of the file browser (made by hubsome) - any other is the code of a field of files

```ts
type MediaType = (typeof mediaTypeValid)[number] | "thumbnail" | (string & {});
```

- **Used by:** [`file/media/delete-for-resource`](hooks.md#file-media-delete-for-resource), [`file/media/get-for-resource`](hooks.md#file-media-get-for-resource), [`file/media/get-original`](hooks.md#file-media-get-original)

### Member

```ts
interface Member extends MemberRaw {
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
```

- **Refers to:** [MemberRaw](#memberraw), [Business](#business), [Event](#event), [Field](#field), [Gender](#gender)
- **Used by:** [`member/update`](hooks.md#member-update)

### MemberAccess

what members may do with the items of a resource - an action without a condition is closed

```ts
interface MemberAccess {
    read?: MemberAccessCondition;
    create?: MemberAccessCondition;
    update?: MemberAccessCondition;
    delete?: MemberAccessCondition;
    /** per field: whether a member reads and writes it - as `field_default` says, unless said otherwise */
    field?: Record<string, MemberAccessFieldRule>;
    /** for every field not named in `field` - all true when left out (writing a resource of hubsome: false) */
    field_default?: MemberAccessFieldRule;
}
```

- **Refers to:** [MemberAccessCondition](#memberaccesscondition), [MemberAccessFieldRule](#memberaccessfieldrule)

### MemberAccessAction

an action a member may take on the items of a resource

```ts
type MemberAccessAction = keyof APIConfigPermission;
```

- **Refers to:** [APIConfigPermission](#apiconfigpermission)

### MemberAccessCondition

a condition on an item, as data - declared by an extension (with the builders of `utility.memberAccess.builder`) or set by an admin (table `member_access`), shown in the backend, evaluated by hubsome

```ts
type MemberAccessCondition =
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
```

- **Refers to:** [MemberAccessAction](#memberaccessaction), [MemberAccessValue](#memberaccessvalue)

### MemberAccessFieldRule

what a member may do with a field: read it, write it as an item is created, write it as an item is changed - e.g. a field set once, when the item is created (`create: true, update: false`)

```ts
interface MemberAccessFieldRule {
    read?: boolean;
    create?: boolean;
    update?: boolean;
}
```

### MemberAccessValue

a value a condition compares with - `{ me: true }` is the member the request is made for

```ts
type MemberAccessValue = { me: true } | string | number | boolean | null;
```

### MemberExport

what `member/export` gives - everything the instance keeps of a member

```ts
interface MemberExport {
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
```

- **Refers to:** [ResourceIdentifier](#resourceidentifier), [ResourceUUID](#resourceuuid)
- **Used by:** [`member/export`](hooks.md#member-export)

### MemberInsert

```ts
interface MemberInsert {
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
```

- **Refers to:** [MemberRaw](#memberraw)
- **Used by:** [`member/create`](hooks.md#member-create)

### MemberRaw

```ts
interface MemberRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid), [Slug](#slug)

### Membership

```ts
interface Membership extends MembershipRaw {
    _resource: "membership";
}
```

- **Refers to:** [MembershipRaw](#membershipraw)
- **Used by:** [`membership/create`](hooks.md#membership-create), [`membership/update`](hooks.md#membership-update), [`policy/verify`](hooks.md#policy-verify)

### MembershipInsert

```ts
interface MembershipInsert {
    uuid?: Membership["uuid"];
    name: Membership["name"];
    description_external?: Membership["description_external"] | EditorContentWritten;
    description_internal?: Membership["description_internal"] | EditorContentWritten;
    created_by?: Membership["created_by"] | null | undefined;
}
```

- **Refers to:** [Membership](#membership), [EditorContentWritten](#editorcontentwritten)
- **Used by:** [`membership/create`](hooks.md#membership-create)

### MembershipRaw

```ts
interface MembershipRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [EditorContent](#editorcontent), [ResourceUUID](#resourceuuid)

### MembershipUpdate

```ts
interface MembershipUpdate {
    uuid: Membership["uuid"];
    name: Membership["name"];
    description_external?: Membership["description_external"] | EditorContentWritten;
    description_internal?: Membership["description_internal"] | EditorContentWritten;
    updated_by?: Membership["updated_by"] | null | undefined;
}
```

- **Refers to:** [Membership](#membership), [EditorContentWritten](#editorcontentwritten)
- **Used by:** [`membership/update`](hooks.md#membership-update)

### MemberTemplate

```ts
interface MemberTemplate extends Member {
    [x: string]: any;
}
```

- **Refers to:** [Member](#member)
- **Used by:** [`member/create`](hooks.md#member-create), [`member/update`](hooks.md#member-update), [`session/signin/request`](hooks.md#session-signin-request), [`session/signin/two-factor`](hooks.md#session-signin-two-factor), [`session/signin/validate`](hooks.md#session-signin-validate), [`session/signup/execute`](hooks.md#session-signup-execute)

### MemberUpdate

```ts
interface MemberUpdate {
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
```

- **Refers to:** [Member](#member), [ResourceFieldUpdate](#resourcefieldupdate)
- **Used by:** [`member/update`](hooks.md#member-update)

### MultiMediaItem

one image of a `multi_media` field - the image is stored as `<name>.<format>` plus the resized versions `<name>_<size>.<format>` under `/media/<resource>/<uuid>/<field code>/`

```ts
interface MultiMediaItem {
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
```

- **Refers to:** [ResourceUUID](#resourceuuid)
- **Used by:** [`field/multi-media/create`](hooks.md#field-multi-media-create), [`field/multi-media/get`](hooks.md#field-multi-media-get)

## N

### Navigation

```ts
interface Navigation extends NavigationRaw {
    _resource: "navigation";
    section: Section[];
}
```

- **Refers to:** [NavigationRaw](#navigationraw), [Section](#section)
- **Used by:** [`navigation/create`](hooks.md#navigation-create), [`navigation/initialize`](hooks.md#navigation-initialize), [`navigation/update`](hooks.md#navigation-update)

### NavigationInitialize

```ts
interface NavigationInitialize {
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
```

- **Refers to:** [Navigation](#navigation), [ResourceUUID](#resourceuuid), [Section](#section)
- **Used by:** [`navigation/initialize`](hooks.md#navigation-initialize)

### NavigationInsert

```ts
interface NavigationInsert {
    uuid?: Navigation["uuid"];
    type: Navigation["type"];
    code: Navigation["code"];
    name: Navigation["name"];
    title?: Navigation["title"];
    created_by?: Navigation["created_by"] | null | undefined;
}
```

- **Refers to:** [Navigation](#navigation)
- **Used by:** [`navigation/create`](hooks.md#navigation-create)

### NavigationRaw

```ts
interface NavigationRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid)

### NavigationUpdate

```ts
interface NavigationUpdate {
    uuid: Navigation["uuid"];
    type: Navigation["type"];
    code: Navigation["code"];
    name: Navigation["name"];
    title?: Navigation["title"];
    updated_by?: Navigation["updated_by"] | null | undefined;
    section?: SectionNavigationUpdate[] | null;
}
```

- **Refers to:** [Navigation](#navigation), [SectionNavigationUpdate](#sectionnavigationupdate)
- **Used by:** [`navigation/update`](hooks.md#navigation-update)

## O

### Order

```ts
interface Order extends OrderRaw {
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
```

- **Refers to:** [OrderRaw](#orderraw), [Field](#field), [OrderArticle](#orderarticle), [Cart](#cart), [Payment](#payment), [SessionIssuerResourceFrontend](#sessionissuerresourcefrontend), [SessionIssuerResourceBackend](#sessionissuerresourcebackend), [PaymentMethod](#paymentmethod), [Invoice](#invoice), [ResourceUUID](#resourceuuid), [OrderTaxItem](#ordertaxitem), [CartDiscount](#cartdiscount)
- **Used by:** [`cart/checkout`](hooks.md#cart-checkout), [`order/cancel`](hooks.md#order-cancel), [`order/create`](hooks.md#order-create), [`order/create-from-cart`](hooks.md#order-create-from-cart), [`order/update`](hooks.md#order-update), [`order/update-status`](hooks.md#order-update-status)

### OrderArticle

a line of an order - its `snapshot` holds what was ordered, the rest is the article as it is now

```ts
type OrderArticle = CartArticle & {
    /** the article was deleted since - the line then only has its `uuid` and its `snapshot` */
    deleted?: boolean;
};
```

- **Refers to:** [CartArticle](#cartarticle)

### OrderArticleSnapshot

```ts
interface OrderArticleSnapshot {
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
```

- **Refers to:** [Article](#article)

### OrderInsert

```ts
interface OrderInsert {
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
```

- **Refers to:** [Order](#order)
- **Used by:** [`cart/checkout`](hooks.md#cart-checkout), [`order/create-from-cart`](hooks.md#order-create-from-cart)

### OrderRaw

```ts
interface OrderRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid), [ResourceIdentifier](#resourceidentifier), [OrderStatus](#orderstatus)

### OrderStatus

```ts
type OrderStatus =
    | "pending"
    | "cancelled"
    | "confirmed"
    | "processing"
    | "shipped"
    | "delivered"
    | "closed";
```

- **Used by:** [`order/update-status`](hooks.md#order-update-status)

### OrderStockOptions

the stock of the articles of a new order - see `order/create-from-cart` and `order/create`

```ts
interface OrderStockOptions {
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
```

- **Used by:** [`cart/checkout`](hooks.md#cart-checkout), [`order/create`](hooks.md#order-create), [`order/create-from-cart`](hooks.md#order-create-from-cart)

### OrderTaxItem

```ts
interface OrderTaxItem {
    rate: number;
    total: number;
}
```

## P

### Page

```ts
interface Page extends PageRaw {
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
```

- **Refers to:** [PageRaw](#pageraw), [EditorContentAsset](#editorcontentasset), [Field](#field), [Collection](#collection), [Tag](#tag), [Policy](#policy)
- **Used by:** [`page/create`](hooks.md#page-create), [`page/initialize`](hooks.md#page-initialize), [`page/update`](hooks.md#page-update)

### PageInsert

```ts
interface PageInsert {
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
```

- **Refers to:** [Page](#page), [EditorContentWritten](#editorcontentwritten)
- **Used by:** [`page/create`](hooks.md#page-create), [`page/initialize`](hooks.md#page-initialize)

### PageRaw

```ts
interface PageRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [Slug](#slug), [EditorContent](#editorcontent), [ResourceUUID](#resourceuuid)

### PageUpdate

```ts
interface PageUpdate {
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
```

- **Refers to:** [Page](#page), [EditorContentWritten](#editorcontentwritten), [ResourceUUID](#resourceuuid), [ResourceFieldUpdate](#resourcefieldupdate)
- **Used by:** [`page/update`](hooks.md#page-update)

### PasskeyDeviceType

```ts
type PasskeyDeviceType = "singleDevice" | "multiDevice";
```

### PasskeyRaw

```ts
interface PasskeyRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceIdentifier](#resourceidentifier), [ResourceUUID](#resourceuuid), [PasskeyDeviceType](#passkeydevicetype)
- **Used by:** [`passkey/get-by-resource`](hooks.md#passkey-get-by-resource), [`passkey/link`](hooks.md#passkey-link), [`passkey/registration/verify`](hooks.md#passkey-registration-verify)

### Payment

```ts
interface Payment extends Omit<PaymentRaw, "config"> {
    _resource: "payment";
    config: PaypalPaymentConfig;
    payment_method: PaymentMethod;
}
```

- **Refers to:** [PaymentRaw](#paymentraw), [PaypalPaymentConfig](#paypalpaymentconfig), [PaymentMethod](#paymentmethod)
- **Used by:** [`payment/create`](hooks.md#payment-create)

### PaymentInsert

```ts
interface PaymentInsert {
    uuid?: PaymentRaw["uuid"];
    payment_method_uuid: PaymentRaw["payment_method_uuid"];
    amount: PaymentRaw["amount"];
    config?: Payment["config"];
    created_by?: PaymentRaw["created_by"] | null | undefined;
}
```

- **Refers to:** [PaymentRaw](#paymentraw), [Payment](#payment)
- **Used by:** [`payment/create`](hooks.md#payment-create)

### PaymentMethod

```ts
type PaymentMethod<T = void> = (T extends void
    ? PaymentMethodRaw
    : T) & {
        _resource: "payment_method";
        business: Business | null;
    };
```

- **Refers to:** [PaymentMethodRaw](#paymentmethodraw), [Business](#business)
- **Used by:** [`payment_method/create`](hooks.md#payment-method-create), [`payment_method/update`](hooks.md#payment-method-update)

### PaymentMethodCashRaw

```ts
interface PaymentMethodCashRaw extends PaymentMethodRawShared {
    type: "cash";
    config: null;
}
```

### PaymentMethodInsert

```ts
type PaymentMethodInsert =
    | PaymentMethodInvoiceInsert
    | PaymentMethodPaypalInsert
    | PaymentMethodStripeInsert;
```

- **Refers to:** [PaymentMethodInvoiceInsert](#paymentmethodinvoiceinsert), [PaymentMethodPaypalInsert](#paymentmethodpaypalinsert), [PaymentMethodStripeInsert](#paymentmethodstripeinsert)
- **Used by:** [`payment_method/create`](hooks.md#payment-method-create)

### PaymentMethodInsertShared

```ts
interface PaymentMethodInsertShared {
    uuid?: PaymentMethod["uuid"];
    code: PaymentMethod["code"];
    name?: PaymentMethod["name"];
    description?: PaymentMethod["description"] | EditorContentWritten;
    business_uuid?: PaymentMethod["business_uuid"];
    active?: PaymentMethod["active"];
    created_by?: PaymentMethod["created_by"] | null | undefined;
}
```

- **Refers to:** [PaymentMethod](#paymentmethod), [EditorContentWritten](#editorcontentwritten)

### PaymentMethodInvoiceInsert

```ts
interface PaymentMethodInvoiceInsert extends PaymentMethodInsertShared {
    type: "invoice";
}
```

- **Refers to:** [PaymentMethodInsertShared](#paymentmethodinsertshared)

### PaymentMethodInvoiceRaw

```ts
interface PaymentMethodInvoiceRaw extends PaymentMethodRawShared {
    type: "invoice";
    config: InvoicePaymentMethodConfig;
}
```

- **Refers to:** [InvoicePaymentMethodConfig](#invoicepaymentmethodconfig)

### PaymentMethodInvoiceUpdate

```ts
interface PaymentMethodInvoiceUpdate extends PaymentMethodUpdateShared {
    type: "invoice";
    config: InvoicePaymentMethodConfig;
}
```

- **Refers to:** [PaymentMethodUpdateShared](#paymentmethodupdateshared), [InvoicePaymentMethodConfig](#invoicepaymentmethodconfig)

### PaymentMethodPaypalInsert

```ts
interface PaymentMethodPaypalInsert extends PaymentMethodInsertShared {
    type: "paypal";
}
```

- **Refers to:** [PaymentMethodInsertShared](#paymentmethodinsertshared)

### PaymentMethodPaypalRaw

```ts
interface PaymentMethodPaypalRaw extends PaymentMethodRawShared {
    type: "paypal";
    config: PaypalPaymentMethodConfig;
}
```

- **Refers to:** [PaypalPaymentMethodConfig](#paypalpaymentmethodconfig)

### PaymentMethodPaypalUpdate

```ts
interface PaymentMethodPaypalUpdate extends PaymentMethodUpdateShared {
    type: "paypal";
    config: PaypalPaymentMethodConfig;
}
```

- **Refers to:** [PaymentMethodUpdateShared](#paymentmethodupdateshared), [PaypalPaymentMethodConfig](#paypalpaymentmethodconfig)

### PaymentMethodPrepaymentRaw

```ts
interface PaymentMethodPrepaymentRaw extends PaymentMethodRawShared {
    type: "pre_payment";
    config: null;
}
```

### PaymentMethodRaw

```ts
type PaymentMethodRaw =
    | PaymentMethodInvoiceRaw
    | PaymentMethodPaypalRaw
    | PaymentMethodStripeRaw
    | PaymentMethodPrepaymentRaw
    | PaymentMethodCashRaw;
```

- **Refers to:** [PaymentMethodInvoiceRaw](#paymentmethodinvoiceraw), [PaymentMethodPaypalRaw](#paymentmethodpaypalraw), [PaymentMethodStripeRaw](#paymentmethodstriperaw), [PaymentMethodPrepaymentRaw](#paymentmethodprepaymentraw), [PaymentMethodCashRaw](#paymentmethodcashraw)

### PaymentMethodStripeInsert

```ts
interface PaymentMethodStripeInsert extends PaymentMethodInsertShared {
    type: "stripe";
}
```

- **Refers to:** [PaymentMethodInsertShared](#paymentmethodinsertshared)

### PaymentMethodStripeRaw

```ts
interface PaymentMethodStripeRaw extends PaymentMethodRawShared {
    type: "stripe";
    config: StripePaymentMethodConfig;
}
```

- **Refers to:** [StripePaymentMethodConfig](#stripepaymentmethodconfig)

### PaymentMethodStripeUpdate

```ts
interface PaymentMethodStripeUpdate extends PaymentMethodUpdateShared {
    type: "stripe";
    config: StripePaymentMethodConfig;
}
```

- **Refers to:** [PaymentMethodUpdateShared](#paymentmethodupdateshared), [StripePaymentMethodConfig](#stripepaymentmethodconfig)

### PaymentMethodUpdate

```ts
type PaymentMethodUpdate =
    | PaymentMethodInvoiceUpdate
    | PaymentMethodPaypalUpdate
    | PaymentMethodStripeUpdate;
```

- **Refers to:** [PaymentMethodInvoiceUpdate](#paymentmethodinvoiceupdate), [PaymentMethodPaypalUpdate](#paymentmethodpaypalupdate), [PaymentMethodStripeUpdate](#paymentmethodstripeupdate)
- **Used by:** [`payment_method/update`](hooks.md#payment-method-update)

### PaymentMethodUpdateShared

```ts
interface PaymentMethodUpdateShared {
    uuid: PaymentMethod["uuid"];
    code: PaymentMethod["code"];
    name?: PaymentMethod["name"];
    description?: PaymentMethod["description"] | EditorContentWritten;
    business_uuid?: PaymentMethod["business_uuid"];
    active?: PaymentMethod["active"];
    updated_by?: PaymentMethod["updated_by"] | null | undefined;
}
```

- **Refers to:** [PaymentMethod](#paymentmethod), [EditorContentWritten](#editorcontentwritten)

### PaymentRaw

```ts
interface PaymentRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid)

### PaypalPaymentConfig

```ts
interface PaypalPaymentConfig {
    order_id: string | null;
    payer_id: string;
    payment_id: string;
}
```

### PaypalPaymentMethodConfig

```ts
interface PaypalPaymentMethodConfig {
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
```

### Policy

```ts
interface Policy extends PolicyRaw {
    _resource: "policy";
    item: {
        business: Business[];
        member: Member[];
        membership: Membership[];
    } | null;
}
```

- **Refers to:** [PolicyRaw](#policyraw), [Business](#business), [Member](#member), [Membership](#membership)
- **Used by:** [`policy/create`](hooks.md#policy-create), [`policy/update`](hooks.md#policy-update)

### PolicyInsert

```ts
interface PolicyInsert {
    uuid?: Policy["uuid"];
    code: Policy["code"];
    name: Policy["name"];
    active?: Policy["active"];
    created_by?: Policy["created_by"] | null | undefined;
}
```

- **Refers to:** [Policy](#policy)
- **Used by:** [`policy/create`](hooks.md#policy-create)

### PolicyRaw

```ts
interface PolicyRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [PolicyResource](#policyresource), [ResourceUUID](#resourceuuid)

### PolicyResource

```ts
type PolicyResource = "business" | "member" | "membership";
```

### PolicyUpdate

```ts
interface PolicyUpdate {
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
```

- **Refers to:** [Policy](#policy), [PolicyResource](#policyresource), [ResourceUUID](#resourceuuid)
- **Used by:** [`policy/update`](hooks.md#policy-update)

### Post

```ts
interface Post extends PostRaw {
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
```

- **Refers to:** [PostRaw](#postraw), [EditorContentAsset](#editorcontentasset), [Collection](#collection), [Field](#field), [Tag](#tag), [Policy](#policy), [Member](#member)
- **Used by:** [`post/create`](hooks.md#post-create), [`post/update`](hooks.md#post-update)

### PostInsert

```ts
interface PostInsert {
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
```

- **Refers to:** [Post](#post), [EditorContentWritten](#editorcontentwritten)
- **Used by:** [`post/create`](hooks.md#post-create)

### PostRaw

```ts
interface PostRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [Slug](#slug), [EditorContent](#editorcontent), [ResourceUUID](#resourceuuid)

### PostUpdate

```ts
interface PostUpdate {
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
```

- **Refers to:** [Post](#post), [EditorContentWritten](#editorcontentwritten), [ResourceUUID](#resourceuuid), [ResourceFieldUpdate](#resourcefieldupdate)
- **Used by:** [`post/update`](hooks.md#post-update)

### Promotion

```ts
interface Promotion extends PromotionRaw {
    _resource: "promotion";
    article: Article[] | null;
    voucher: Voucher[] | null;
    field: Field[] | null;
}
```

- **Refers to:** [PromotionRaw](#promotionraw), [Article](#article), [Voucher](#voucher), [Field](#field)
- **Used by:** [`promotion/create`](hooks.md#promotion-create), [`promotion/update`](hooks.md#promotion-update)

### PromotionInsert

```ts
interface PromotionInsert {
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
```

- **Refers to:** [Promotion](#promotion), [EditorContentWritten](#editorcontentwritten)
- **Used by:** [`promotion/create`](hooks.md#promotion-create)

### PromotionRaw

```ts
interface PromotionRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [EditorContent](#editorcontent), [ResourceUUID](#resourceuuid)

### PromotionUpdate

```ts
interface PromotionUpdate {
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
```

- **Refers to:** [Promotion](#promotion), [EditorContentWritten](#editorcontentwritten), [ResourceFieldUpdate](#resourcefieldupdate), [ResourceUUID](#resourceuuid)
- **Used by:** [`promotion/update`](hooks.md#promotion-update)

### PublicationRaw

when an item goes online or offline on its own - of any resource with `published`, see `publication/schedule`

```ts
interface PublicationRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    publish_at: Date | null;
    unpublish_at: Date | null;
    created_at: Date;
    created_by: string;
}
```

- **Refers to:** [ID](#id), [ResourceUUID](#resourceuuid), [ResourceIdentifier](#resourceidentifier)
- **Used by:** [`publication/schedule`](hooks.md#publication-schedule)

## R

### Resource

```ts
interface Resource extends ResourceRaw {
    _resource: "resource";
    field: Field[] | null;
}
```

- **Refers to:** [ResourceRaw](#resourceraw), [Field](#field)
- **Used by:** [`resource/create`](hooks.md#resource-create), [`resource/initialize`](hooks.md#resource-initialize), [`resource/update`](hooks.md#resource-update)

### ResourceBase

```ts
interface ResourceBase<T = void> {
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
```

- **Refers to:** [ResourceUUID](#resourceuuid), [ResourceIdentifier](#resourceidentifier), [Field](#field), [Policy](#policy)
- **Used by:** [`share/resolve`](hooks.md#share-resolve), [`policy/verify`](hooks.md#policy-verify), [`session/signin/code`](hooks.md#session-signin-code), [`password/reset/execute`](hooks.md#password-reset-execute), [`password/reset/verify`](hooks.md#password-reset-verify)

### ResourceExportOptions

```ts
interface ResourceExportOptions {
    format: WorkbookFormat;
    data_format?: WorkbookDataFormat;
    text_format?: WorkbookTextFormat;
}
```

- **Refers to:** [WorkbookFormat](#workbookformat), [WorkbookDataFormat](#workbookdataformat), [WorkbookTextFormat](#workbooktextformat)
- **Used by:** [`export/resource/create`](hooks.md#export-resource-create)

### ResourceFieldUpdate

```ts
interface ResourceFieldUpdate {
    code: Field["code"];
    value: Field["value"];
}
```

- **Refers to:** [Field](#field)

### ResourceHasResourceRaw

```ts
interface ResourceHasResourceRaw extends QueryResultRow {
    id: ID;
    code: string;
    source_resource_uuid: ResourceUUID;
    source_resource: ResourceIdentifier;
    target_resource_uuid: ResourceUUID;
    target_resource: ResourceIdentifier;
    config?: string;
}
```

- **Refers to:** [ID](#id), [ResourceUUID](#resourceuuid), [ResourceIdentifier](#resourceidentifier)

### ResourceIdentifier

```ts
type ResourceIdentifier = string;
```

- **Used by:** [`page/delete`](hooks.md#page-delete), [`file/media/delete-for-resource`](hooks.md#file-media-delete-for-resource), [`file/media/get`](hooks.md#file-media-get), [`file/media/get-for-resource`](hooks.md#file-media-get-for-resource), [`file/media/get-original`](hooks.md#file-media-get-original), [`field/multi-media/create`](hooks.md#field-multi-media-create), [`field/multi-media/delete`](hooks.md#field-multi-media-delete), [`field/multi-media/get`](hooks.md#field-multi-media-get), [`shared/create`](hooks.md#shared-create), [`shared/delete`](hooks.md#shared-delete), [`shared/initialize`](hooks.md#shared-initialize), [`shared/patch`](hooks.md#shared-patch) and 46 more hooks

### ResourceInsert

```ts
interface ResourceInsert {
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
```

- **Refers to:** [Resource](#resource), [MemberAccess](#memberaccess), [FieldInsert](#fieldinsert)
- **Used by:** [`resource/create`](hooks.md#resource-create), [`resource/initialize`](hooks.md#resource-initialize)

### ResourceRaw

```ts
interface ResourceRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceTemplate](#resourcetemplate), [ComponentType](#componenttype), [ResourceUUID](#resourceuuid)

### ResourceTable

```ts
type ResourceTable =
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
```

### ResourceTemplate

```ts
type ResourceTemplate =
    | "article"
    | "business"
    | "member"
    | "membership"
    | "page"
    | "post"
    | "shared";
```

### ResourceUpdate

```ts
interface ResourceUpdate {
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
```

- **Refers to:** [Resource](#resource)
- **Used by:** [`resource/update`](hooks.md#resource-update)

### ResourceUUID

```ts
type ResourceUUID = string;
```

- **Used by:** [`page/delete`](hooks.md#page-delete), [`page/initialize`](hooks.md#page-initialize), [`post/delete`](hooks.md#post-delete), [`collection/delete`](hooks.md#collection-delete), [`tag/delete`](hooks.md#tag-delete), [`navigation/delete`](hooks.md#navigation-delete), [`section/create`](hooks.md#section-create), [`section/delete`](hooks.md#section-delete), [`section/update`](hooks.md#section-update), [`global/delete`](hooks.md#global-delete), [`file/media/delete-for-resource`](hooks.md#file-media-delete-for-resource), [`file/media/get`](hooks.md#file-media-get) and 140 more hooks

### Revision

a version as a list shows it, without its data

```ts
type Revision = Omit<RevisionRaw, "data">;
```

- **Refers to:** [RevisionRaw](#revisionraw)
- **Used by:** [`revision/list`](hooks.md#revision-list)

### RevisionRaw

a version of a page, a post, a template or an item of a custom resource - its state after a change, see hook/revision/shared.ts

```ts
interface RevisionRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    data: Record<string, unknown>;
    created_at: Date;
    created_by: string;
    created_by_resource?: string | null;
}
```

- **Refers to:** [ID](#id), [ResourceUUID](#resourceuuid), [ResourceIdentifier](#resourceidentifier)

### RobotRule

```ts
interface RobotRule {
    user_agent: string;
    allow: string[] | null;
    disallow: string[] | null;
}
```

### Role

```ts
interface Role extends RoleRaw {
    _resource: "role";
    user: User[];
    component: Component[];
}
```

- **Refers to:** [RoleRaw](#roleraw), [User](#user), [Component](#component)
- **Used by:** [`role/create`](hooks.md#role-create), [`role/update`](hooks.md#role-update)

### RoleInsert

```ts
interface RoleInsert {
    uuid?: Role["uuid"];
    code: Role["code"];
    name: Role["name"];
    administrator?: Role["administrator"] | null;
    created_by?: Role["created_by"] | null | undefined;
}
```

- **Refers to:** [Role](#role)
- **Used by:** [`role/create`](hooks.md#role-create)

### RoleRaw

```ts
interface RoleRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid)

### RoleUpdate

```ts
interface RoleUpdate {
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
```

- **Refers to:** [Role](#role), [ResourceUUID](#resourceuuid), [APIConfigPermission](#apiconfigpermission)
- **Used by:** [`role/update`](hooks.md#role-update)

### RouterRedirectStatus

the statuses a redirect may answer with: 301 and 308 permanent, 302 and 307 temporary - 307 and 308 keep the method

```ts
type RouterRedirectStatus = 301 | 302 | 307 | 308;
```

### RouterRoute

a redirect of the website, see scripts/route/redirect.ts

```ts
interface RouterRoute {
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
```

- **Refers to:** [RouterRedirectStatus](#routerredirectstatus), [ResourceIdentifier](#resourceidentifier), [ResourceUUID](#resourceuuid)

## S

### ScheduleJobRun

how a run of a schedule job ended

```ts
interface ScheduleJobRun {
    at: Date;
    /** in milliseconds - null when it is not known (the backup, whose run is the one of the plan) */
    duration: number | null;
    status: "success" | "error";
    error: string | null;
}
```

- **Used by:** [`schedule_job/run`](hooks.md#schedule-job-run)

### ScheduleJobStatus

a schedule job, run at set times - one of hubsome (`core`) or one of an extension (`utility.scheduleJob.register`)

```ts
interface ScheduleJobStatus {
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
```

- **Refers to:** [ScheduleJobRun](#schedulejobrun)
- **Used by:** [`schedule_job/list`](hooks.md#schedule-job-list)

### Script

```ts
interface Script extends ScriptRaw {
    _resource: "script";
    type: ScriptType;
    position: ScriptPosition;
    cookie: Cookie[];
    page: Page[];
}
```

- **Refers to:** [ScriptRaw](#scriptraw), [ScriptType](#scripttype), [ScriptPosition](#scriptposition), [Cookie](#cookie), [Page](#page)
- **Used by:** [`script/create`](hooks.md#script-create), [`script/update`](hooks.md#script-update)

### ScriptInsert

```ts
interface ScriptInsert {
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
```

- **Refers to:** [Script](#script)
- **Used by:** [`script/create`](hooks.md#script-create)

### ScriptPosition

where a script is written into the page: into the head (`inject.header`) or at the end of the body (`inject.footer`)

```ts
type ScriptPosition = "head" | "body";
```

### ScriptRaw

```ts
interface ScriptRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ScriptType](#scripttype), [ScriptPosition](#scriptposition), [ResourceUUID](#resourceuuid)

### ScriptType

how a script gets into the page: loaded from an address (`source`), written inline (`js`) or as the markup given (`html`)

```ts
type ScriptType = "source" | "js" | "html";
```

### ScriptUpdate

```ts
interface ScriptUpdate {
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
```

- **Refers to:** [Script](#script), [ResourceUUID](#resourceuuid)
- **Used by:** [`script/update`](hooks.md#script-update)

### SearchEntry

a result of the search that is no item of a resource - a page of the backend, a section of a theme, a page of an external service. found by its title, description, keywords and address. it is listed in the result under its `group`, next to the items of the resources, and carries `_entry: true` there

```ts
interface SearchEntry {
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
```

### SearchOptions

```ts
interface SearchOptions {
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
```

- **Refers to:** [ResourceIdentifier](#resourceidentifier), [SearchEntry](#searchentry), [SessionId](#sessionid)
- **Used by:** [`search/backend`](hooks.md#search-backend), [`search/frontend`](hooks.md#search-frontend)

### SearchSourceContext

what the function of a search source gets along with the query

```ts
interface SearchSourceContext {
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
```

- **Refers to:** [SessionId](#sessionid), [ResourceUUID](#resourceuuid)

### SearchSourceDefinition

a source of entries for the search of the backend or of the website, registered with `search/register` in the `init` of an extension

```ts
interface SearchSourceDefinition {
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
```

- **Refers to:** [SearchEntry](#searchentry), [SearchSourceContext](#searchsourcecontext)
- **Used by:** [`search/register`](hooks.md#search-register)

### Section

```ts
interface Section extends SectionRaw {
    _resource: "section";
    item: Site[] | null;
}
```

- **Refers to:** [SectionRaw](#sectionraw), [Site](#site)
- **Used by:** [`section/create`](hooks.md#section-create), [`section/update`](hooks.md#section-update)

### SectionInsert

```ts
interface SectionInsert {
    uuid?: Section["uuid"];
    title?: Section["title"];
    subdivided?: Section["subdivided"];
    position?: Section["position"];
    created_by?: Section["created_by"] | null | undefined;
}
```

- **Refers to:** [Section](#section)
- **Used by:** [`section/create`](hooks.md#section-create)

### SectionNavigationUpdate

```ts
interface SectionNavigationUpdate {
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
```

- **Refers to:** [Section](#section), [ResourceUUID](#resourceuuid)

### SectionRaw

```ts
interface SectionRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid)

### SectionUpdate

```ts
interface SectionUpdate {
    uuid: Section["uuid"];
    title?: Section["title"];
    subdivided?: Section["subdivided"];
    position?: Section["position"];
    updated_by?: Section["updated_by"] | null | undefined;
}
```

- **Refers to:** [Section](#section)
- **Used by:** [`section/update`](hooks.md#section-update)

### SessionId

```ts
type SessionId = string;
```

- **Used by:** [`search/frontend`](hooks.md#search-frontend), [`session/signin/execute`](hooks.md#session-signin-execute), [`session/signin/request`](hooks.md#session-signin-request), [`session/signin/two-factor`](hooks.md#session-signin-two-factor), [`session/signup/request`](hooks.md#session-signup-request), [`password/reset/request`](hooks.md#password-reset-request), [`cookie/consent`](hooks.md#cookie-consent)

### SessionIssuer

```ts
type SessionIssuer =
    | SessionIssuerFrontend
    | SessionIssuerBackend
    | SessionIssuerAPI;
```

- **Refers to:** [SessionIssuerFrontend](#sessionissuerfrontend), [SessionIssuerBackend](#sessionissuerbackend), [SessionIssuerAPI](#sessionissuerapi)
- **Used by:** [`session/signin/execute`](hooks.md#session-signin-execute)

### SessionIssuerAPI

```ts
type SessionIssuerAPI = "api";
```

### SessionIssuerBackend

```ts
type SessionIssuerBackend = "user";
```

### SessionIssuerFrontend

```ts
type SessionIssuerFrontend = "guest" | "member";
```

### SessionIssuerResourceBackend

```ts
type SessionIssuerResourceBackend = User;
```

- **Refers to:** [User](#user)

### SessionIssuerResourceFrontend

```ts
type SessionIssuerResourceFrontend = Guest | Member;
```

- **Refers to:** [Guest](#guest), [Member](#member)

### SettingCoreAccess

```ts
interface SettingCoreAccess {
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
```

- **Refers to:** [SettingCoreAccessSignup](#settingcoreaccesssignup), [SettingCoreAccessPrivatePasswordDataset](#settingcoreaccessprivatepassworddataset)
- **Used by:** [`setting/core/update-access`](hooks.md#setting-core-update-access)

### SettingCoreAccessPrivatePasswordDataset

```ts
interface SettingCoreAccessPrivatePasswordDataset {
    value: string;
    description?: string | null;
}
```

### SettingCoreAccessSignup

```ts
interface SettingCoreAccessSignup {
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
```

- **Refers to:** [SettingCoreAccessSignupMode](#settingcoreaccesssignupmode), [SettingCoreAccessSignupDomainMode](#settingcoreaccesssignupdomainmode), [SettingCoreAccessSignupDomainDataset](#settingcoreaccesssignupdomaindataset)

### SettingCoreAccessSignupDomainDataset

one entry of the domain list. the description is for whoever reads the setting later - a bare list of domains says nothing about why any of them is on it

```ts
interface SettingCoreAccessSignupDomainDataset {
    value: string;
    description?: string | null;
}
```

### SettingCoreAccessSignupDomainMode

how the domain list of a signup is read: - `include` - only addresses on one of the listed domains may register, an empty list lets nobody in. this is the default, because a list that is read the other way round would silently open the signup to everybody the moment it is emptied - `exclude` - every address may register except the ones on a listed domain, an empty list lets everybody in

```ts
type SettingCoreAccessSignupDomainMode = "include" | "exclude";
```

### SettingCoreAccessSignupMode

what a self service registration is allowed to do: - `disabled` - no signup at all, the request route answers 403 - `approval` - the account is created but stays inactive until a user ticks "Aktiv" on it - `direct` - the account is active the moment the mailed link is redeemed

```ts
type SettingCoreAccessSignupMode = "disabled" | "approval" | "direct";
```

### SettingCoreArticle

```ts
interface SettingCoreArticle {
    relationship: {
        parent: {
            inherit: boolean;
            overwrite: boolean;
        };
    };
}
```

- **Used by:** [`setting/core/update-article`](hooks.md#setting-core-update-article)

### SettingCoreBackup

the plan of the backups hubsome makes on its own

```ts
interface SettingCoreBackup {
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
```

- **Refers to:** [ResourceUUID](#resourceuuid), [BackupTarget](#backuptarget), [BackupRun](#backuprun)
- **Used by:** [`setting/core/update-backup`](hooks.md#setting-core-update-backup)

### SettingCoreBrand

```ts
interface SettingCoreBrand {
    business: {
        uuid: ResourceUUID | null;
    };
}
```

- **Refers to:** [ResourceUUID](#resourceuuid)
- **Used by:** [`setting/core/update-brand`](hooks.md#setting-core-update-brand)

### SettingCoreImage

```ts
interface SettingCoreImage {
    size: {
        /** also used as suffix for the generated media files (e. g. `avatar_{name}.webp`) */
        name: string;
        /** either a width or a height need to be defined */
        width: number | null;
        /** either a width or a height need to be defined */
        height: number | null;
    }[];
}
```

- **Used by:** [`setting/core/update-image`](hooks.md#setting-core-update-image)

### SettingCoreInvoice

```ts
interface SettingCoreInvoice {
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
```

- **Refers to:** [SettingReference](#settingreference), [ResourceUUID](#resourceuuid)
- **Used by:** [`setting/core/update-invoice`](hooks.md#setting-core-update-invoice)

### SettingCoreLanguage

```ts
interface SettingCoreLanguage
    extends Omit<SettingCoreLanguageRaw, "available"> {
    available: Country[];
}
```

- **Refers to:** [SettingCoreLanguageRaw](#settingcorelanguageraw), [Country](#country)
- **Used by:** [`setting/core/update-language`](hooks.md#setting-core-update-language)

### SettingCoreLanguageRaw

```ts
interface SettingCoreLanguageRaw {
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
```

- **Refers to:** [Country](#country)
- **Used by:** [`setting/core/update-language`](hooks.md#setting-core-update-language)

### SettingCoreLink

```ts
interface SettingCoreLink {
    root: {
        name: string;
        url: string;
    };
    backend: {
        namespace: string;
    };
}
```

- **Used by:** [`setting/core/update-link`](hooks.md#setting-core-update-link)

### SettingCoreLinkage

```ts
interface SettingCoreLinkage {
    server: LinkageServer[] | null;
    client: LinkageClient[] | null;
}
```

- **Refers to:** [LinkageServer](#linkageserver), [LinkageClient](#linkageclient)
- **Used by:** [`setting/core/update-linkage`](hooks.md#setting-core-update-linkage)

### SettingCoreLinkageRaw

```ts
interface SettingCoreLinkageRaw {
    server: LinkageServer[] | null;
    client: LinkageClientRaw[] | null;
}
```

- **Refers to:** [LinkageServer](#linkageserver), [LinkageClientRaw](#linkageclientraw)
- **Used by:** [`setting/core/update-linkage`](hooks.md#setting-core-update-linkage)

### SettingCoreOrder

```ts
interface SettingCoreOrder {
    /** the order number of every order hubsome creates */
    reference: SettingReference;
    mail: {
        /** the buyer gets the mails of the order (created, status changed, cancelled) */
        customer: boolean;
        /** an address that gets a copy of every new order, e.g. the one of the shop - `null` for none */
        notify: string | null;
    };
}
```

- **Refers to:** [SettingReference](#settingreference)
- **Used by:** [`setting/core/update-order`](hooks.md#setting-core-update-order)

### SettingCoreOrderReset

when the order numbers start at 1 again: never, with every year or with every month

```ts
type SettingCoreOrderReset = "never" | "year" | "month";
```

### SettingCoreRouter

```ts
interface SettingCoreRouter {
    /** the redirects of the website - with `active` off, none of them is followed */
    routes: RouterRoute[] | null;
    active: boolean;
    /** a redirect from the old address of an item to its new one, created when its address changes */
    automatic: {
        active: boolean;
        http_status: RouterRedirectStatus;
    };
}
```

- **Refers to:** [RouterRoute](#routerroute), [RouterRedirectStatus](#routerredirectstatus)
- **Used by:** [`setting/core/update-router`](hooks.md#setting-core-update-router)

### SettingCoreSecurity

```ts
interface SettingCoreSecurity {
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
```

- **Used by:** [`setting/core/update-csp`](hooks.md#setting-core-update-csp)

### SettingCoreSEO

```ts
interface SettingCoreSEO {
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
```

- **Refers to:** [RobotRule](#robotrule)
- **Used by:** [`setting/core/update-seo`](hooks.md#setting-core-update-seo)

### SettingCoreSocial

```ts
interface SettingCoreSocial {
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
```

- **Used by:** [`setting/core/update-social`](hooks.md#setting-core-update-social)

### SettingCoreStatus

```ts
interface SettingCoreStatus {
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
```

- **Used by:** [`setting/core/update-maintenance`](hooks.md#setting-core-update-maintenance)

### SettingCoreType

```ts
type SettingCoreType =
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
```

### SettingKind

```ts
type SettingKind = "core" | "theme";
```

### SettingRaw

```ts
type SettingRaw =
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
```

- **Refers to:** [SettingRawCoreAccess](#settingrawcoreaccess), [SettingRawCoreArticle](#settingrawcorearticle), [SettingRawCoreBrand](#settingrawcorebrand), [SettingRawCoreImage](#settingrawcoreimage), [SettingRawCoreLanguage](#settingrawcorelanguage), [SettingRawCoreLink](#settingrawcorelink), [SettingRawCoreLinkage](#settingrawcorelinkage), [SettingRawCoreRouter](#settingrawcorerouter), [SettingRawCoreOrder](#settingrawcoreorder), [SettingRawCoreInvoice](#settingrawcoreinvoice), [SettingRawCoreBackup](#settingrawcorebackup), [SettingRawCoreSEO](#settingrawcoreseo), [SettingRawCoreSecurity](#settingrawcoresecurity), [SettingRawCoreSocial](#settingrawcoresocial), [SettingRawCoreStatus](#settingrawcorestatus), [SettingRawThemeView](#settingrawthemeview), [SettingRawThemeEditor](#settingrawthemeeditor), [SettingRawThemeConsent](#settingrawthemeconsent), [SettingRawThemeConfig](#settingrawthemeconfig)

### SettingRawCoreAccess

```ts
interface SettingRawCoreAccess extends SettingRawShared {
    type: "access";
    data: SettingCoreAccess;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreAccess](#settingcoreaccess)

### SettingRawCoreArticle

```ts
interface SettingRawCoreArticle extends SettingRawShared {
    type: "article";
    data: SettingCoreArticle;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreArticle](#settingcorearticle)

### SettingRawCoreBackup

```ts
interface SettingRawCoreBackup extends SettingRawShared {
    type: "backup";
    data: SettingCoreBackup;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreBackup](#settingcorebackup)

### SettingRawCoreBrand

```ts
interface SettingRawCoreBrand extends SettingRawShared {
    type: "brand";
    data: SettingCoreBrand;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreBrand](#settingcorebrand)

### SettingRawCoreImage

```ts
interface SettingRawCoreImage extends SettingRawShared {
    type: "image";
    data: SettingCoreImage;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreImage](#settingcoreimage)

### SettingRawCoreInvoice

```ts
interface SettingRawCoreInvoice extends SettingRawShared {
    type: "invoice";
    data: SettingCoreInvoice;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreInvoice](#settingcoreinvoice)

### SettingRawCoreLanguage

```ts
interface SettingRawCoreLanguage extends SettingRawShared {
    type: "language";
    data: SettingCoreLanguageRaw;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreLanguageRaw](#settingcorelanguageraw)

### SettingRawCoreLink

```ts
interface SettingRawCoreLink extends SettingRawShared {
    type: "link";
    data: SettingCoreLink;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreLink](#settingcorelink)

### SettingRawCoreLinkage

```ts
interface SettingRawCoreLinkage extends SettingRawShared {
    type: "linkage";
    data: SettingCoreLinkageRaw;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreLinkageRaw](#settingcorelinkageraw)

### SettingRawCoreOrder

```ts
interface SettingRawCoreOrder extends SettingRawShared {
    type: "order";
    data: SettingCoreOrder;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreOrder](#settingcoreorder)

### SettingRawCoreRouter

```ts
interface SettingRawCoreRouter extends SettingRawShared {
    type: "router";
    data: SettingCoreRouter;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreRouter](#settingcorerouter)

### SettingRawCoreSecurity

```ts
interface SettingRawCoreSecurity extends SettingRawShared {
    type: "security";
    data: SettingCoreSecurity;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreSecurity](#settingcoresecurity)

### SettingRawCoreSEO

```ts
interface SettingRawCoreSEO extends SettingRawShared {
    type: "seo";
    data: SettingCoreSEO;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreSEO](#settingcoreseo)

### SettingRawCoreSocial

```ts
interface SettingRawCoreSocial extends SettingRawShared {
    type: "social";
    data: SettingCoreSocial;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreSocial](#settingcoresocial)

### SettingRawCoreStatus

```ts
interface SettingRawCoreStatus extends SettingRawShared {
    type: "status";
    data: SettingCoreStatus;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingCoreStatus](#settingcorestatus)

### SettingRawShared

```ts
interface SettingRawShared extends QueryResultRow {
    id: number;
    updated_at: Date | null;
    updated_by: string;
    kind: SettingKind;
    type: SettingType;
}
```

- **Refers to:** [SettingKind](#settingkind), [SettingType](#settingtype)

### SettingRawThemeConfig

```ts
interface SettingRawThemeConfig extends SettingRawShared {
    type: "config";
    data: SettingThemeConfig;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingThemeConfig](#settingthemeconfig)

### SettingRawThemeConsent

```ts
interface SettingRawThemeConsent extends SettingRawShared {
    type: "consent";
    data: SettingThemeConsent;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingThemeConsent](#settingthemeconsent)

### SettingRawThemeEditor

```ts
interface SettingRawThemeEditor extends SettingRawShared {
    type: "editor";
    data: SettingThemeEditor;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingThemeEditor](#settingthemeeditor)

### SettingRawThemeView

```ts
interface SettingRawThemeView extends SettingRawShared {
    type: "view";
    data: SettingThemeView;
}
```

- **Refers to:** [SettingRawShared](#settingrawshared), [SettingThemeView](#settingthemeview)

### SettingReference

a sequence of numbers: `pattern` with `next`, padded with zeros to `digits`

```ts
interface SettingReference {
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
```

- **Refers to:** [SettingCoreOrderReset](#settingcoreorderreset)

### SettingThemeConfig

what the users of the backend set for the options of the themes, see `theme/option`

```ts
interface SettingThemeConfig {
    /** by the directory of the theme - only the values that differ from the default of their option */
    value: Record<string, ThemeConfigValues>;
}
```

- **Refers to:** [ThemeConfigValues](#themeconfigvalues)

### SettingThemeConsent

the cookie banner hubsome generates for the website, see `theme/consent`

```ts
interface SettingThemeConsent {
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
```

- **Refers to:** [SettingThemeConsentBanner](#settingthemeconsentbanner)
- **Used by:** [`setting/theme/update-consent`](hooks.md#setting-theme-update-consent)

### SettingThemeConsentBanner

```ts
type SettingThemeConsentBanner = "theme" | "on" | "off";
```

### SettingThemeEditor

how the content of the editor is marked up on the website

```ts
interface SettingThemeEditor {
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
```

- **Refers to:** [SettingThemeEditorDefaultStyles](#settingthemeeditordefaultstyles)
- **Used by:** [`setting/theme/update-editor`](hooks.md#setting-theme-update-editor)

### SettingThemeEditorDefaultStyles

```ts
type SettingThemeEditorDefaultStyles = "theme" | "on" | "off";
```

### SettingThemeType

```ts
type SettingThemeType = "view" | "editor" | "consent" | "config";
```

### SettingThemeView

```ts
interface SettingThemeView {
    mapping: SettingThemeViewMapping[] | null;
}
```

- **Refers to:** [SettingThemeViewMapping](#settingthemeviewmapping)
- **Used by:** [`setting/theme/update-view-mapping`](hooks.md#setting-theme-update-view-mapping)

### SettingThemeViewMapping

```ts
interface SettingThemeViewMapping {
    type: "view" | "layout";
    tag_uuid: ResourceUUID;
    view: string;
}
```

- **Refers to:** [ResourceUUID](#resourceuuid)

### SettingType

```ts
type SettingType = SettingCoreType | SettingThemeType;
```

- **Refers to:** [SettingCoreType](#settingcoretype), [SettingThemeType](#settingthemetype)

### Share

```ts
interface Share extends ShareRaw {
    _resource: "share";
}
```

- **Refers to:** [ShareRaw](#shareraw)
- **Used by:** [`share/update`](hooks.md#share-update)

### SharedTemplate

```ts
interface SharedTemplate<T = void> extends SharedTemplateRaw {
    _resource: ResourceTemplate;
    _resource_alias?: string | undefined;
    field?: Field[] | null;
    field_data?: T | Record<string,any>;
    [key: string]: any;
}
```

- **Refers to:** [SharedTemplateRaw](#sharedtemplateraw), [ResourceTemplate](#resourcetemplate), [Field](#field)
- **Used by:** [`shared/create`](hooks.md#shared-create), [`shared/initialize`](hooks.md#shared-initialize), [`shared/patch`](hooks.md#shared-patch), [`shared/update`](hooks.md#shared-update), [`revision/restore`](hooks.md#revision-restore)

### SharedTemplateInsert

```ts
interface SharedTemplateInsert {
    uuid?: SharedTemplate["uuid"];
    slug?: SharedTemplate["slug"];
    page_uuid?: SharedTemplate["page_uuid"];
    sitemap_exclude?: SharedTemplate["sitemap_exclude"];
    published?: SharedTemplate["published"];
    created_by?: SharedTemplate["created_by"] | null | undefined;
    [x: string]: any;
}
```

- **Refers to:** [SharedTemplate](#sharedtemplate)
- **Used by:** [`shared/create`](hooks.md#shared-create), [`shared/initialize`](hooks.md#shared-initialize)

### SharedTemplateRaw

```ts
interface SharedTemplateRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [Slug](#slug), [ResourceUUID](#resourceuuid)

### SharedTemplateUpdate

```ts
interface SharedTemplateUpdate {
    uuid: SharedTemplate["uuid"];
    slug?: SharedTemplate["slug"];
    page_uuid?: SharedTemplate["page_uuid"];
    sitemap_exclude?: SharedTemplate["sitemap_exclude"];
    published?: SharedTemplate["published"];
    updated_by?: ResourceUUID | null | undefined;
    [x: string]: any;
}
```

- **Refers to:** [SharedTemplate](#sharedtemplate), [ResourceUUID](#resourceuuid)
- **Used by:** [`shared/initialize`](hooks.md#shared-initialize), [`shared/update`](hooks.md#shared-update)

### ShareLink

a share as the share hooks hand it out - with the token that opens it and the public link

```ts
interface ShareLink extends ShareRaw {
    _resource: "share";
    /** the secret part of the link */
    token: string;
    url: string;
}
```

- **Refers to:** [ShareRaw](#shareraw)
- **Used by:** [`share/create`](hooks.md#share-create), [`share/get-by-resource`](hooks.md#share-get-by-resource), [`share/resolve`](hooks.md#share-resolve), [`share/update`](hooks.md#share-update)

### ShareRaw

```ts
interface ShareRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceIdentifier](#resourceidentifier), [ResourceUUID](#resourceuuid)

### Site

```ts
type Site = Page | Post;
```

- **Refers to:** [Page](#page), [Post](#post)

### Slug

```ts
type Slug = string;
```

### StripePaymentMethodConfig

```ts
interface StripePaymentMethodConfig {
    /** pk_test_… or pk_live_… - public by design */
    publishable_key: string | null;
    /** sk_test_… or sk_live_… (or a restricted rk_…) - stored encrypted */
    secret_key: string | null;
    /** whsec_… - the signing secret of the webhook endpoint in the stripe dashboard, stored encrypted */
    webhook_secret: string | null;
    /** the currency of the payments, iso code in lower case - eur by default */
    currency: string;
}
```

### Subscription

```ts
interface Subscription extends SubscriptionRaw {
    payment_method: Pick<PaymentMethodRaw, "uuid" | "code" | "name" | "type"> | null;
    article: Pick<ArticleRaw, "uuid" | "name"> | null;
    _resource: "subscription";
}
```

- **Refers to:** [SubscriptionRaw](#subscriptionraw), [PaymentMethodRaw](#paymentmethodraw), [ArticleRaw](#articleraw)
- **Used by:** [`subscription/cancel`](hooks.md#subscription-cancel), [`subscription/confirm`](hooks.md#subscription-confirm), [`subscription/create`](hooks.md#subscription-create), [`subscription/get`](hooks.md#subscription-get), [`subscription/get-by-resource`](hooks.md#subscription-get-by-resource), [`subscription/start`](hooks.md#subscription-start), [`subscription/sync`](hooks.md#subscription-sync), [`subscription/update`](hooks.md#subscription-update)

### SubscriptionConfig

what a provider needs to know about a subscription again

```ts
interface SubscriptionConfig {
    /** the plan (paypal) or price (stripe) it was created with */
    plan_id?: string | null;
    /** the customer at the provider (stripe) */
    customer_id?: string | null;
    /** the checkout it was started with (stripe) */
    checkout_id?: string | null;
    [key: string]: unknown;
}
```

### SubscriptionInsert

```ts
interface SubscriptionInsert {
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
```

- **Refers to:** [Subscription](#subscription), [ResourceIdentifier](#resourceidentifier)
- **Used by:** [`subscription/create`](hooks.md#subscription-create)

### SubscriptionInterval

```ts
type SubscriptionInterval = "day" | "week" | "month" | "year";
```

- **Used by:** [`payment_method/stripe/create-price`](hooks.md#payment-method-stripe-create-price), [`subscription/ensure-plan`](hooks.md#subscription-ensure-plan), [`subscription/start`](hooks.md#subscription-start)

### SubscriptionPlan

```ts
interface SubscriptionPlan extends SubscriptionPlanRaw {
    _resource: "subscription_plan";
}
```

- **Refers to:** [SubscriptionPlanRaw](#subscriptionplanraw)
- **Used by:** [`subscription/ensure-plan`](hooks.md#subscription-ensure-plan)

### SubscriptionPlanRaw

```ts
interface SubscriptionPlanRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid), [SubscriptionInterval](#subscriptioninterval)

### SubscriptionRaw

```ts
interface SubscriptionRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid), [ResourceIdentifier](#resourceidentifier), [SubscriptionStatus](#subscriptionstatus), [SubscriptionConfig](#subscriptionconfig)

### SubscriptionStatus

the state of a subscription, the same for every provider: - `pending`: created, not yet approved or paid at the provider - `active`: running and paid up to `paid_until` - `cancelled`: ends at `paid_until` - usable until then, no further payments - `suspended`: a payment failed, the provider retries or gives up - `expired`: ended

```ts
type SubscriptionStatus = "pending" | "active" | "cancelled" | "suspended" | "expired";
```

### SubscriptionUpdate

```ts
interface SubscriptionUpdate {
    uuid: Subscription["uuid"];
    external_id?: Subscription["external_id"];
    status?: Subscription["status"];
    paid_until?: Subscription["paid_until"] | string;
    config?: Subscription["config"];
    updated_by?: ResourceIdentifier | null | undefined;
}
```

- **Refers to:** [Subscription](#subscription), [ResourceIdentifier](#resourceidentifier)
- **Used by:** [`subscription/update`](hooks.md#subscription-update)

## T

### TableColumnDefinition

```ts
type TableColumnDefinition = {
    /** the internal column identifier */
    id: string;
    /** the name of the column used in the table */
    name: string
}
```

- **Used by:** [`file/table/create`](hooks.md#file-table-create), [`export/resource/create`](hooks.md#export-resource-create)

### TableRowDefinition

```ts
type TableRowDefinition = {
    [x: string]: string | number | boolean;
};
```

- **Used by:** [`file/table/create`](hooks.md#file-table-create)

### Tag

```ts
interface Tag extends TagRaw {
    _resource: "tag";
}
```

- **Refers to:** [TagRaw](#tagraw)
- **Used by:** [`tag/create`](hooks.md#tag-create), [`tag/update`](hooks.md#tag-update)

### TagInsert

```ts
interface TagInsert {
    uuid?: Tag["uuid"];
    name: Tag["name"];
    slug?: Tag["slug"];
    description?: Tag["description"];
    internal?: Tag["internal"];
    published?: Tag["published"];
    created_by?: Tag["created_by"] | null | undefined;
}
```

- **Refers to:** [Tag](#tag)
- **Used by:** [`tag/create`](hooks.md#tag-create)

### TagRaw

```ts
interface TagRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [Slug](#slug), [EditorContent](#editorcontent), [ResourceUUID](#resourceuuid)

### TagUpdate

```ts
interface TagUpdate {
    uuid: Tag["uuid"];
    name: Tag["name"];
    slug?: Tag["slug"];
    description?: Tag["description"];
    internal?: Tag["internal"];
    published?: Tag["published"];
    updated_by?: Tag["updated_by"] | null | undefined;
}
```

- **Refers to:** [Tag](#tag)
- **Used by:** [`tag/update`](hooks.md#tag-update)

### TaxRate

```ts
interface TaxRate extends TaxRateRaw {
    _resource: "tax_rate";
}
```

- **Refers to:** [TaxRateRaw](#taxrateraw)
- **Used by:** [`tax_rate/create`](hooks.md#tax-rate-create), [`tax_rate/update`](hooks.md#tax-rate-update)

### TaxRateInsert

```ts
interface TaxRateInsert {
    uuid?: TaxRate["uuid"];
    name: TaxRate["name"];
    rate: TaxRate["rate"];
    created_by?: TaxRate["created_by"] | null | undefined;
}
```

- **Refers to:** [TaxRate](#taxrate)
- **Used by:** [`tax_rate/create`](hooks.md#tax-rate-create)

### TaxRateRaw

```ts
interface TaxRateRaw extends QueryResultRow {
    id: ID;
    uuid: UUID;
    name: string;
    rate: number;
    created_at: Date;
    created_by: ResourceUUID;
    updated_at: Date | null;
    updated_by: string | null;
}
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid)

### TaxRateUpdate

```ts
interface TaxRateUpdate {
    uuid: TaxRate["uuid"];
    name: TaxRate["name"];
    rate: TaxRate["rate"];
    updated_by?: TaxRate["updated_by"] | null | undefined;
}
```

- **Refers to:** [TaxRate](#taxrate)
- **Used by:** [`tax_rate/update`](hooks.md#tax-rate-update)

### Template

```ts
interface Template extends TemplateRaw {
    html: string | null;
    css: string | null;
    js: string | null;
    css_minified: string | null;
    js_minified: string | null;
    /** the css and js of the content alone, without those of its cards - for the website only */
    _inject: EditorContentAsset;
    _resource: "template";
}
```

- **Refers to:** [TemplateRaw](#templateraw), [EditorContentAsset](#editorcontentasset)
- **Used by:** [`template/create`](hooks.md#template-create), [`template/initialize`](hooks.md#template-initialize), [`template/update`](hooks.md#template-update), [`template/validate`](hooks.md#template-validate)

### TemplateInsert

```ts
interface TemplateInsert {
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
```

- **Refers to:** [Template](#template)
- **Used by:** [`template/create`](hooks.md#template-create), [`template/initialize`](hooks.md#template-initialize)

### TemplateRaw

```ts
interface TemplateRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [ResourceUUID](#resourceuuid), [EditorContent](#editorcontent), [Template](#template)

### TemplateUpdate

```ts
interface TemplateUpdate {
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
```

- **Refers to:** [Template](#template)
- **Used by:** [`template/update`](hooks.md#template-update)

### Theme

```ts
interface Theme extends ThemeRaw {
    _resource: "theme";
    file: File & {
        path_absolute: string;
    };
}
```

- **Refers to:** [ThemeRaw](#themeraw), [File](#file)
- **Used by:** [`file/theme/create`](hooks.md#file-theme-create)

### ThemeConfig

the config.json of a theme - its schema is `themeConfigSchema` (scripts/theme/config-schema.ts)

```ts
interface ThemeConfig {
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
```

- **Refers to:** [ThemeOption](#themeoption), [EditorPatternDefinition](#editorpatterndefinition), [ConsentBannerPosition](#consentbannerposition)

### ThemeConfigValue

null: a number nobody set and the theme has no default for

```ts
type ThemeConfigValue = string | number | boolean | null;
```

- **Used by:** [`setting/theme/update-config`](hooks.md#setting-theme-update-config)

### ThemeConfigValues

the values of the options of a theme by their key

```ts
type ThemeConfigValues = Record<string, ThemeConfigValue>;
```

- **Refers to:** [ThemeConfigValue](#themeconfigvalue)
- **Used by:** [`setting/theme/update-config`](hooks.md#setting-theme-update-config)

### ThemeOption

an option of a theme (`setting.custom` of its config.json) - `type` is the field the backend shows for it

```ts
type ThemeOption =
    | (ThemeOptionTextField & { type: "text" })
    | (ThemeOptionTextField & { type: "textarea" })
    | (ThemeOptionBase & { type: "number"; default?: number; min?: number; max?: number; step?: number })
    | (ThemeOptionBase & { type: "boolean"; default?: boolean })
    /** a hex color with six digits, e.g. `#2563eb` */
    | (ThemeOptionBase & { type: "color"; default?: string })
    | (ThemeOptionBase & { type: "select"; default?: string; options: { value: string; label?: ThemeOptionText }[] });
```

- **Refers to:** [ThemeOptionText](#themeoptiontext)

### ThemeOptionText

a text of an option in the backend - one for every language, or one per language (`{ en: "…", de: "…" }`)

```ts
type ThemeOptionText = string | Record<string, string>;
```

### ThemeRaw

```ts
interface ThemeRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid), [ThemeConfig](#themeconfig)

### Token

```ts
interface Token extends TokenRaw {
    _resource: "token";
}
```

- **Refers to:** [TokenRaw](#tokenraw)
- **Used by:** [`token/create`](hooks.md#token-create), [`token/generic/create`](hooks.md#token-generic-create), [`token/generic/get-by-resource`](hooks.md#token-generic-get-by-resource), [`token/generic/verify`](hooks.md#token-generic-verify), [`password/reset/verify`](hooks.md#password-reset-verify)

### TokenRaw

```ts
interface TokenRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceIdentifier](#resourceidentifier), [ResourceUUID](#resourceuuid), [TokenType](#tokentype)
- **Used by:** [`session/signin/request`](hooks.md#session-signin-request)

### TokenType

```ts
type TokenType = "signin" | "signup" | "password_reset" | "preview" | "access" | "webauthn_signin" | "webauthn_registration" | "share" | "generic" | "authorization" | "device_authorization" | "two_factor";
```

### TwoFactorStatus

what a page or the backend may know of the second factor of an account - never its secret

```ts
interface TwoFactorStatus {
    active: boolean;
    confirmed_at: Date | null;
    last_used_at: Date | null;
    /** how many recovery codes are left */
    recovery_count: number;
}
```

- **Used by:** [`two_factor/status`](hooks.md#two-factor-status)

## U

### Unit

```ts
interface Unit extends UnitRaw {
    _resource: "unit";
}
```

- **Refers to:** [UnitRaw](#unitraw)
- **Used by:** [`unit/create`](hooks.md#unit-create), [`unit/update`](hooks.md#unit-update)

### UnitInsert

```ts
interface UnitInsert {
    uuid?: Unit["uuid"];
    name: Unit["name"];
    type: Unit["type"];
    symbol: Unit["symbol"];
    created_by?: Unit["created_by"] | null | undefined;
}
```

- **Refers to:** [Unit](#unit)
- **Used by:** [`unit/create`](hooks.md#unit-create)

### UnitRaw

```ts
interface UnitRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid)

### UnitUpdate

```ts
interface UnitUpdate {
    uuid: Unit["uuid"];
    name: Unit["name"];
    type: Unit["type"];
    symbol: Unit["symbol"];
    updated_by?: Unit["updated_by"] | null | undefined;
}
```

- **Refers to:** [Unit](#unit)
- **Used by:** [`unit/update`](hooks.md#unit-update)

### User

```ts
interface User extends UserRaw {
    _resource: "user";
    /** whether a password signin is set up for this user */
    has_password: boolean;
    /** whether a signin with the password asks for a code of an authenticator app, see hook/two-factor */
    has_two_factor: boolean;
    business: Business;
    gender: Gender | null;
    role: Role;
}
```

- **Refers to:** [UserRaw](#userraw), [Business](#business), [Gender](#gender), [Role](#role)
- **Used by:** [`user/create`](hooks.md#user-create), [`user/update`](hooks.md#user-update)

### UserConfig

```ts
interface UserConfig {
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
```

- **Refers to:** [UserConfigEditorPreview](#userconfigeditorpreview)

### UserConfigEditorPreview

the preview of the content of a page or post (partial content-preview): between the editor and its settings (split), instead of them (only) or closed, at the width of a device. `shown` is the mode it opens in again once it was closed

```ts
type UserConfigEditorPreview = {
    mode: "off" | "split" | "only";
    width: "desktop" | "tablet" | "mobile";
    shown: "split" | "only";
};
```

### UserInsert

```ts
interface UserInsert {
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
```

- **Refers to:** [User](#user)
- **Used by:** [`user/create`](hooks.md#user-create)

### UserRaw

```ts
interface UserRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [ResourceUUID](#resourceuuid), [UserConfig](#userconfig)

### UserUpdate

```ts
interface UserUpdate {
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
```

- **Refers to:** [User](#user)
- **Used by:** [`user/update`](hooks.md#user-update)

### UUID

```ts
type UUID = string;
```

## V

### Voucher

```ts
interface Voucher extends VoucherRaw {
    _resource: "voucher";
    /** the articles the voucher applies to (linked through resource_has_resource) - null means every article */
    article: Article[] | null;
    /** how often it was redeemed, by everybody */
    usage_count?: number;
    /** the latest redemptions, the newest first */
    redemption?: { resource: string; resource_uuid: ResourceUUID; order_uuid: ResourceUUID | null; created_at: Date }[];
}
```

- **Refers to:** [VoucherRaw](#voucherraw), [Article](#article), [ResourceUUID](#resourceuuid)
- **Used by:** [`voucher/calculate`](hooks.md#voucher-calculate), [`voucher/create`](hooks.md#voucher-create), [`voucher/get`](hooks.md#voucher-get), [`voucher/list`](hooks.md#voucher-list), [`voucher/update`](hooks.md#voucher-update)

### VoucherDuration

whether the discount of a voucher applies once or to every recurring payment (e.g. of a subscription)

```ts
type VoucherDuration = "once" | "forever";
```

### VoucherInsert

```ts
interface VoucherInsert {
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
```

- **Refers to:** [Voucher](#voucher), [ResourceUUID](#resourceuuid), [ResourceIdentifier](#resourceidentifier)
- **Used by:** [`voucher/create`](hooks.md#voucher-create)

### VoucherRaw

```ts
interface VoucherRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [ResourceUUID](#resourceuuid), [VoucherType](#vouchertype), [VoucherDuration](#voucherduration)

### VoucherRedemption

```ts
interface VoucherRedemption extends VoucherRedemptionRaw {
    _resource: "voucher_redemption";
}
```

- **Refers to:** [VoucherRedemptionRaw](#voucherredemptionraw)
- **Used by:** [`voucher/get-redemptions`](hooks.md#voucher-get-redemptions), [`voucher/redeem`](hooks.md#voucher-redeem)

### VoucherRedemptionRaw

one redemption of a voucher by an owner (a member, a guest …), e.g. in a signup or an order

```ts
interface VoucherRedemptionRaw extends QueryResultRow {
    id: ID;
    uuid: ResourceUUID;
    voucher_uuid: ResourceUUID;
    resource: string;
    resource_uuid: ResourceUUID;
    order_uuid: ResourceUUID | null;
    created_at: Date;
    created_by: ResourceUUID;
}
```

- **Refers to:** [ID](#id), [ResourceUUID](#resourceuuid)

### VoucherType

what a voucher takes off: - `percentage`: `value` percent of the price - `fixed`: `value` in the currency of the price - `free`: the whole price, `value` is ignored

```ts
type VoucherType = "percentage" | "fixed" | "free";
```

### VoucherUpdate

```ts
interface VoucherUpdate {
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
```

- **Refers to:** [Voucher](#voucher), [ResourceUUID](#resourceuuid), [ResourceIdentifier](#resourceidentifier)
- **Used by:** [`voucher/update`](hooks.md#voucher-update)

### VoucherValidation

the voucher behind a code, with what it is still good for - see `voucher/validate`

```ts
interface VoucherValidation {
    voucher: Voucher;
    /** redemptions so far, of everybody */
    usage_count: number;
    /** redemptions left, null without a limit */
    usage_left: number | null;
}
```

- **Refers to:** [Voucher](#voucher)
- **Used by:** [`voucher/validate`](hooks.md#voucher-validate)

## W

### Webhook

a webhook as the core cache holds it - without its secret

```ts
interface Webhook extends Omit<WebhookRaw, "secret"> {
    /** the first and the last characters of the secret, to tell them apart */
    secret_hint: string | null;
    _resource: "webhook";
}
```

- **Refers to:** [WebhookRaw](#webhookraw)
- **Used by:** [`webhook/create`](hooks.md#webhook-create), [`webhook/update`](hooks.md#webhook-update)

### WebhookInsert

```ts
interface WebhookInsert {
    uuid?: Webhook["uuid"];
    name: Webhook["name"];
    description?: Webhook["description"];
    url: Webhook["url"];
    method?: Webhook["method"];
    event?: Webhook["event"];
    active?: Webhook["active"];
    created_by?: Webhook["created_by"] | null;
}
```

- **Refers to:** [Webhook](#webhook)
- **Used by:** [`webhook/create`](hooks.md#webhook-create)

### WebhookMethod

the http methods a webhook can be sent with, stored in lower case - a get carries the event in its query

```ts
type WebhookMethod = "post" | "put" | "patch" | "delete" | "get";
```

### WebhookRaw

an address that is sent the events of hubsome it subscribed to

```ts
interface WebhookRaw extends QueryResultRow {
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
```

- **Refers to:** [ID](#id), [UUID](#uuid), [WebhookMethod](#webhookmethod), [ResourceUUID](#resourceuuid)

### WebhookUpdate

```ts
interface WebhookUpdate {
    uuid: Webhook["uuid"];
    name: Webhook["name"];
    description: Webhook["description"];
    url: Webhook["url"];
    method: Webhook["method"];
    event: Webhook["event"];
    active: Webhook["active"];
    updated_by?: Webhook["updated_by"];
}
```

- **Refers to:** [Webhook](#webhook)
- **Used by:** [`webhook/update`](hooks.md#webhook-update)

### WorkbookDataFormat

```ts
type WorkbookDataFormat = "raw" | "default";
```

### WorkbookFormat

```ts
type WorkbookFormat = "xlsx" | "csv" | "json";
```

### WorkbookTextFormat

```ts
type WorkbookTextFormat = "markdown" | "html" | "plain";
```

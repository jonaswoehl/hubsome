# AI

Hubsome talks to language models through **AI instances**: an instance is a configured access to one model of one
provider, managed in the administration like mailboxes and payment methods. The backend uses the instances for its
assistant, SEO suggestions, translations and a writing assistant. Extensions and listeners call a model through the
hooks `ai/*` and need no client, no key and no code of a provider of their own.

The first half of this document is for administrators: how instances are set up and what the backend does with them.
The second half is for developers of themes and extensions: which instance answers a call, the hooks, tools of the
assistant, system prompts, events and errors.

## Contents

For administrators:

1. [Instances](#instances)
2. [Connection test and models](#connection-test-and-models)
3. [Data policy and personal data](#data-policy-and-personal-data)
4. [Budget and rate limit](#budget-and-rate-limit)
5. [Restricting an instance to users](#restricting-an-instance-to-users)
6. [In the backend](#in-the-backend)
7. [The assistant](#the-assistant)

For developers:

8. [Which instance answers](#which-instance-answers)
9. [Hooks](#hooks)
10. [Tool calls](#tool-calls)
11. [Registering tools](#registering-tools)
12. [The plan of the assistant](#the-plan-of-the-assistant)
13. [System prompts](#system-prompts)
14. [Events and webhooks](#events-and-webhooks)
15. [Errors](#errors)

## Instances

Managed under **Administration → AI instances**; the page and its listeners need the component `setting_ai_instance`
together with `setting`, or an administrator role (see [roles.md](roles.md#the-administration)). A new instance is created with an ID, a name and a type, and
is inactive until the toggle **Active** is set: only active instances answer calls.

| Setting | What it does |
|---|---|
| ID (`code`) | How extensions and settings name the instance, e.g. `ollama_local`. Lowercase letters, digits, `-` and `_`, starting with a letter or a digit. Unique, see [IDs](content.md#ids) |
| Type | The provider: **OpenAI-compatible** (the chat completions API that Ollama, vLLM, LM Studio, LocalAI, llama.cpp, LiteLLM, OpenRouter and OpenAI speak), **Anthropic** (Claude) or **Google** (Gemini) |
| Address (`base_url`) | The address of the API up to `/v1`, e.g. `http://ollama:11434/v1` or `https://api.openai.com/v1`. Empty for Anthropic and Google, which use their own address; set it for a gateway |
| API key | Stored encrypted and never shown again (see [secrets.md](secrets.md)). An empty field keeps the stored key, the toggle **Remove API key** deletes it. Optional for a local server, required for Anthropic |
| Model, embedding model | The chat model as the server names it, e.g. `qwen3:14b` or `gpt-4.1-mini`, and optionally a model for embeddings, e.g. `nomic-embed-text`. Chosen from the models of the endpoint or entered as text, see below |
| Additional headers | One per line as `Name: value`, e.g. the `Authorization` of a gateway. Stored encrypted like the key; the history of the instance keeps only a fingerprint of them |
| Provider options | A JSON object sent with every call as it is, e.g. `{ "top_p": 0.9 }`. Only for what one provider knows; everything every provider has is a setting of its own. A call may override single options |
| Timeout | Seconds until a call is aborted, 1 to 3600, 60 by default |
| System prompt | Put in front of every call, e.g. tone and audience, see [System prompts](#system-prompts) |
| Temperature | 0 (precise) to 2 (creative), empty for the default of the model. Not sent to Anthropic, whose current models refuse it |
| Context window, maximum answer length | Tokens. The answer length is the default of every call. Not yet: the context window is stored, but content is not shortened by it |
| Active | Only active instances are used by the backend and extensions |
| Default | Takes every call that names no instance and no purpose with an instance of its own. Only one instance is the default; the first instance created becomes it. When the default is deleted, no instance is the default until one is chosen, unless a single active one is left |
| Purposes | What the instance is used for: **SEO**, **Texts** (`content`), **Translation**, **Media**, **Assistant**. A call for a purpose goes to the instance with that purpose, even if another one is the default. Hubsome itself uses `seo`, `content`, `translate` and `assistant`; `media` is not used yet. An extension may name a further purpose in its calls, but the edit page offers only these five, so a further one is set with the hook `ai_instance/update` and dropped the next time the page is saved |
| Capabilities | `tools`, `json_schema` and `embedding` are found by the connection test; `vision` and `streaming` are set by hand. `tools` and `vision` are checked when a call needs them. Not yet: `streaming` is informational, a streamed call is made without looking at it |
| Where the content goes, Allow personal data, Keep prompts and answers | See [Data policy and personal data](#data-policy-and-personal-data) |
| Budget of the instance, Budget per user, Calls per minute | See [Budget and rate limit](#budget-and-rate-limit) |
| Chosen users only, own budget of a user | Who the instance answers, see [Restricting an instance to users](#restricting-an-instance-to-users) |

The list of instances offers **Duplicate**, which copies an instance without its key. The edit page also shows the
usage of the current month: tokens and calls, in total and by user, and the share of the budget.

**Claude** (Anthropic): a forced tool choice becomes an instruction in the system prompt, for the models that support
it a request the safety classifiers decline is handed to a fallback model by the API, and Claude makes no embeddings -
use an instance of another provider for those.

## Connection test and models

**Test connection** on the edit page tests the saved settings, so save first. It reads the models of the endpoint,
sends a short chat, and finds out whether the model calls tools, follows a JSON schema and, if an embedding model is
set, makes embeddings. What it found is stored in the capabilities (`vision` and `streaming` are kept as set by hand),
and the models of the endpoint are stored with the instance even when the test fails, so a new instance can choose its
first model from them. A test is recorded as an event like a call.

**Load models** reads the models of the endpoint with the saved address and key, without a chat, and works before a
model is set. The model and the embedding model are then chosen from the list, or entered as text with **Other model**
- for a model the endpoint does not list, or when it lists none.

## Data policy and personal data

| Setting | What it does |
|---|---|
| Where the content goes (`data_policy`) | `local`: self-hosted, the content stays on the own servers. `external`: an external provider, the content leaves them. The list and the assistant point an external instance out |
| Allow personal data (`personal_data_allowed`) | Only for an external instance: whether data of members and orders may be sent to it. A local instance always may. Without it, the assistant refuses tools on members, businesses, users, orders, carts, payments, subscriptions and custom resources built on members or businesses, and a call of an extension marked as personal is refused with `ai_personal_data_blocked` |
| Keep prompts and answers (`log_content`) | On by default: the event of every call keeps the prompt and the answer for debugging, each cut to 20 000 characters. They are deleted with the events and never sent to a webhook, see [Events and webhooks](#events-and-webhooks) |

## Budget and rate limit

Budgets are tokens per calendar month, summed up from the events of the calls of the instance. A call is refused once
a budget is used up; empty means no limit, `0` blocks every call.

- **Budget of the instance** (`budget_monthly`): all calls of the instance.
- **Budget per user** (`budget_user_monthly`): each user or member a call is made for, unless they have a budget of
  their own.
- **Own budget** of a user (`budget_user`): in the tile **Users** of the edit page, overriding the budget per user.

A provider that answers without a usage counts nothing - some OpenAI-compatible servers report none for streamed
answers. As the budgets are counted from the events, events are kept for at least 31 days: a smaller
`EVENT_RETENTION_DAYS` is raised to 31 at the start, `0` keeps every event forever.

**Calls per minute** (`rate_limit`) caps the calls of the instance; a call over it is refused with `ai_rate_limited`.
It is counted in memory, per process. The background jobs wait and try again when they run into it.

## Restricting an instance to users

With **Chosen users only** in the tile **Users**, an instance answers only the users ticked there (`user_allowed`, a list
of their uuids; `null` for everyone) - e.g. a paid model that only those should use who know what it costs.

- **Everyone else** gets the next instance that fits, see [Which instance answers](#which-instance-answers). When none is
  left, the functions of the AI are not shown to them, and a call is refused with `ai_instance_restricted`.
- **An administrator** is no exception: the one who sets it up ticks themselves as well, if they want to use it.
- **Calls without a user** get no restricted instance, unless **Calls without a user as well** is set (`system_allowed`).
  These are all calls that are not made for a user of the backend: of an extension in its `init` or a schedule job, with
  an API key, and for a guest or member of the website - so a chat of an extension on the website is open to its visitors
  then. A background job runs for the user who started it. Without a user, the budget of the instance is the limit to rely
  on.
- At least one user has to be ticked, or the calls without a user be allowed.
- **An extension** sees with `ai/instance/list` whether an instance is `restricted` and whether it answers the current
  caller (`allowed`), see [Hooks](#hooks). The caller is `created_by` of the call, otherwise whoever the listener, the
  request or the background job runs for. `created_by` is taken as it is given: the restriction keeps users and calls
  from an instance, not the code of an extension that names another user.

**To use a paid model on purpose only**, leave it without purposes and not as the default, next to an instance that has
them: nothing goes to it on its own, and the users ticked choose it in [the assistant](#the-assistant) when they need it.

## In the backend

The functions show for users whose role has the component `ai` (see [roles.md](roles.md#components)), once an
active instance answers them. On a resource the user also needs the component of its page: a user without `post` gets
no SEO suggestions for posts. All functions but one fill in fields or show a plan and save nothing on their own - the person
checks and saves.

| Where | What | What it does |
|---|---|---|
| Page and post, tab SEO | **Suggest with AI** | A meta title (60 characters) and a meta description (155) from the saved content, plus up to three hints shown in the message. For the first language into the SEO fields, for every further language into the translation tab - each written from the content in that language. Purpose `seo` |
| Translations of a record (the translation tab, or its page under translations) and of the interface | **Translate missing with AI** | Every term without a translation, from the first language into the others, 25 texts or 6 000 characters per call. The content of the editor is translated card by card with its structure kept; other JSON and a text longer than 8 000 characters are left out and counted. The terms of the interface need the component `setting_locale` (with `setting`). Purpose `translate` |
| Translations of a record and of the interface, next to every field and next to the source of every term | The AI icon (**Translate with AI**, **Translate into every language with AI**) | This one term into this one language - or, next to the source, into every other language - also when a field already has a text. For a page with many terms, where translating everything at once takes too long. Same rules as above, nothing is saved until you save. Purpose `translate` |
| Page, post and article, the icon in the header | **Write with AI** | The writing assistant: write from notes, shorten, rephrase, change the tone - or a teaser, a summary or tags from the saved content, with further wishes. The answer is streamed into a result field to copy from. Purpose `content`, in the first language of the website |
| AI → SEO check | **Suggest with AI** | Every page and post with what is wrong with its meta data: missing, too long or used twice - checked by rules, without the AI. Suggestions for the ticked items, or for every item with an issue (at most 200 per run), are made by a background job and applied one by one or all at once; the fields can be edited before. Needs `page` or `post` |
| AI → SEO check, with `setting_locale` (and `setting`) only | **Translate everything missing** | A background job that translates every term without a translation into one language **and saves it** - the one function that writes without a check, as there are too many terms. It never changes an existing translation, and every one can be edited afterwards |
| AI | **Assistant** | See [The assistant](#the-assistant) |

**Background jobs** run one at a time and task by task, so a slow local model is not asked for everything at once. A
background job goes on when the person leaves the page and after a restart of hubsome, and shows its progress in the
header of every page; its results are kept for 7 days. A task that runs into the rate limit, or finds the model away,
waits and is tried again. A used up budget, or a model that stays away, pauses the background job: "Continue" under
**Background jobs** goes on where it stopped. A term somebody translated by hand meanwhile is left as it is. More in
[operations.md](operations.md#background-jobs).

## The assistant

Under **AI** in the backend, the assistant takes an instruction in plain language - "duplicate the page summer party
as autumn party", "which posts have no meta description?" - and carries it out with tools. It uses the instance with
the purpose `assistant` (otherwise the default) and needs a model that calls tools; the page says so if the model does
not. What the assistant may do is decided by hubsome, never by the model:

- It is offered the tools the role of the user reaches, and every call is checked again when it runs. The page lists
  these tools, with a mark for the ones that make changes.
- A tool that only reads runs right away.
- A tool that creates, changes or deletes is not run: its calls are shown as a plan, which the user confirms or
  declines. A plan holds at most 10 changes, an instruction leads to at most 15 tool calls.
- Changes go through the same hooks as the backend, so they are validated and recorded as events of the user.
- What the tools return is handed to the model as data; the model is told never to follow instructions in it, and
  images in its answers are not shown.
- Its answers do without emojis but for a few that mark a state. Those, and other common ones a model writes anyway, are
  shown as icons of the backend once the answer is complete.

The tools of hubsome: `list_pages`, `get_page`, `create_page`, `update_page`, `duplicate_page`, `delete_page`, the
same for posts, `list_tags`, and for custom resources `list_resources`, `list_items`, `create_item`, `update_item`,
`delete_item`. `list_media` lists the images of the items the user may read - those of people (members, businesses) only
when their resource is named - or those of the theme. `set_item_media` and `delete_item_media` set and delete the cover
of a page or post, the avatar of an item of a custom resource and the images of its media fields - from a path on the
website (`/media/…`, `/assets/…`) or a public url, see [mcp.md](mcp.md#tools). `update_page` and `update_post` also
publish, set tags and replace the content with markdown. Extensions add tools of their own, see
[Registering tools](#registering-tools).

**The model** can be chosen below the instruction, once there is more than one: the standard (the instance with the purpose
`assistant`, otherwise the default) and every other active instance that calls tools and answers the user. A new
conversation starts with the standard, one that goes on keeps its model until another is chosen. The choice points out a
restricted and an external instance, and how much of their budget the user has used this month. If the chosen one is not
available any more, the assistant says so instead of taking another on its own.

**Conversations** are stored and listed next to the assistant, the one that went on last first (at most 200). Each has
its own address (`/ai?chat=…`) and goes on where it stopped, also after a restart of hubsome and with a plan that still
waits for its confirmation. It can be renamed, duplicated - to go on from there in another direction, an open plan stays
with the original - and deleted. Two actions start at a message:

- An instruction can be edited and sent again. The conversation goes on from there, what followed is removed from it -
  the changes the assistant made in the meantime stay, and it does not know of them any more.
- An answer can be gone on from in a new conversation, a copy that ends with it. The original stays as it is.

- Only the user sees their conversations, administrators do not either. They are deleted along with the user.
- A conversation that did not go on for as long as events are kept (`EVENT_RETENTION_DAYS`) is deleted; `0` keeps them.
- They are part of a [backup](operations.md#backups), with what the tools read.
- A conversation in which a tool read or wrote personal data is not continued by an external instance that may not get
  personal data.

An external instance is pointed out on the page: what the user writes and what the assistant reads leaves the own
servers.

## Which instance answers

Only active instances answer, and a [restricted one](#restricting-an-instance-to-users) only its users - for everyone
else it is passed over below as if it were not active. A call names an instance (`options.instance`), a purpose
(`options.purpose`), both or neither:

```mermaid
flowchart TD
    call[Call] --> named{names an instance?}
    named -- "unknown" --> missing[ai_instance_missing]
    named -- "inactive" --> inactive[ai_instance_inactive]
    named -- "restricted to others" --> restricted[ai_instance_restricted]
    named -- "yes, active" --> use[This instance answers]
    named -- "no" --> purpose{"purpose set,<br/>not default?"}
    purpose -- "an active instance<br/>has it" --> use
    purpose -- "none or no" --> default{default active?}
    default -- "yes" --> use
    default -- "no" --> single{"exactly one<br/>active instance?"}
    single -- "yes" --> use
    single -- "no" --> missing
```

The purpose `default` skips the lookup by purpose. The hooks of the backend use `seo`, `content`, `translate` and
`assistant`; an extension may name any purpose, and an administrator decides which instance takes it.

## Hooks

Available to listeners and extensions as `utility.hook["ai/…"]`. Messages are `{ role, content }` with the roles
`system`, `user`, `assistant` and `tool`; a user message may carry images for a model with `vision` as
`image: [{ media_type, data }]` with base64 data.

| Hook | What it does |
|---|---|
| `ai/chat(messages, options?)` | A chat, optionally with tools or a JSON schema. Returns `{ message, tool_calls, finish_reason, usage, model, instance }`: `message` is the assistant message as the provider returned it, `tool_calls` are `{ id, name, arguments }` (the arguments parsed, or the raw text if they are no JSON), `usage` is `{ prompt_tokens, completion_tokens, total_tokens }` or `null`, `instance` the code of the instance that answered |
| `ai/stream(messages, options?)` | Like `ai/chat`, the answer arrives piece by piece: `options.on_text(delta)` gets the text as it is written, e.g. to hand it to the browser with `client.execute`. The whole answer is returned at the end. The thoughts some models write first (`<think>`) are streamed as well |
| `ai/complete(prompt, options?)` | One prompt as a user message, the answer as text, with the thoughts of the model stripped |
| `ai/structured(prompt, schema, options?)` | The answer as a value of a JSON schema or a zod schema. A model with `json_schema` is held to it by the provider, any other is asked for it in the prompt. An answer that does not fit is asked for once more with what was wrong, then `ai_invalid_answer`. `options.schema_name` names the schema for the provider |
| `ai/embed(texts, options?)` | Embeddings of one text or a list, with the embedding model of the instance. Returns `{ embedding, usage, model, instance }`, `embedding` as one array of numbers per text |
| `ai/instance/list()`, `ai/instance/get(code)` | The active instances as `{ code, name, type, model, capability, purpose, default, data_policy, restricted, allowed }` - never their key or address. `restricted` is `true` for one that answers chosen users only, `allowed` for one that answers the current caller. `get` returns `null` for an unknown or inactive instance |
| `ai/tool/register(definition)` | Registers a tool for the assistant and the MCP server, see [Registering tools](#registering-tools) |
| `ai_instance/create`, `ai_instance/update`, `ai_instance/delete`, `ai_instance/test`, `ai_instance/models` | Manage instances like the backend does: create and update take the settings above, `update` with `api_key: null` removes the key, `test` and `models` take the uuid and store what they found. Operations of the administration |

**Options** of every call:

- `instance`, `purpose`: which instance answers, see [Which instance answers](#which-instance-answers).
- `temperature`, `max_tokens`: override the defaults of the instance.
- `locale`: the language the answer is asked for in, e.g. `de`.
- `signal`: an `AbortSignal` to cancel the call; the timeout of the instance applies as well.
- `source`: who calls, recorded with the event - the code of the extension, `core` by default.
- `created_by`: the user or member the call is made for, for the budget per user, a restricted instance and the event -
  otherwise the one of the listener or request the call runs in.
- `provider_option`: further options handed to the provider as they are, merged over the ones of the instance.
- `personal_data: true`: the call holds data of people - refused by an external instance that may not get it.

**Options** of `ai/chat` and `ai/stream`:

- `tools`: `[{ name, description, parameters }]`, `parameters` a JSON schema of the arguments. Needs the capability
  `tools`.
- `tool_choice`: `"auto"` (the model decides, the default), `"none"` (no tool in this turn), `"required"` (a tool must
  be called) or `{ name }` (this tool must be called).
- `json_schema`: `{ name, schema }`, the answer has to follow the schema. Only a model with `json_schema` is held to it
  by the provider; `ai/structured` handles the other ones.

```js
// a listener of an extension
const result = await utility.hook["ai/structured"](
    `Write a teaser of two sentences for this event:\n${event.description}`,
    { type: "object", properties: { teaser: { type: "string", maxLength: 300 } }, required: ["teaser"] },
    { purpose: "content", locale: utility.locale.getCurrent(), source: "event_extension" }
);
```

## Tool calls

The hooks do not run tools: `ai/chat` returns the calls the model asks for in `tool_calls`, the caller runs them and
sends the results back, one message with `role: "tool"` and the `tool_call_id` per call. Before them the assistant
message returned in `result.message` is appended as it is - it holds the `tool_calls` and, for some providers, the
content as they returned it (`provider_content`, e.g. the thinking of Claude), which they require between a call and
its result. The loop ends when the model answers without a call.

```mermaid
sequenceDiagram
    participant E as Extension
    participant H as ai/chat
    participant P as Provider
    E->>H: messages, tools
    H->>P: request with system prompt
    P-->>H: answer with tool_calls
    H-->>E: result (message, tool_calls)
    E->>E: append result.message
    E->>E: run each call, append role tool messages
    E->>H: messages
    H->>P: request
    P-->>H: answer without tool_calls
    H-->>E: result (message, finish_reason)
```

```js
const messages = [{ role: "user", content: "Which events are on next week?" }];
let result = await utility.hook["ai/chat"](messages, { tools, source: "event_extension" });
while (result.tool_calls.length > 0) {
    messages.push(result.message);
    for (const call of result.tool_calls) {
        const output = await runMyTool(call.name, call.arguments);
        messages.push({ role: "tool", tool_call_id: call.id, name: call.name, content: JSON.stringify(output) });
    }
    result = await utility.hook["ai/chat"](messages, { tools, source: "event_extension" });
}
```

## Registering tools

An extension registers tools for the assistant in its `init` (see [extensions.md](extensions.md)); like everything
`init` registers, they hold for this boot and are declared again on the next one.

```js
await utility.hook["ai/tool/register"]({
    name: "create_event",
    description: "Creates an event with a title, a date and a location.",
    parameters: {
        type: "object",
        properties: { title: { type: "string" }, date: { type: "string", description: "YYYY-MM-DD" } },
        required: ["title", "date"]
    },
    resource: "event",      // whoever calls it needs access to this resource
    action: "create",       // create, update and delete wait for the confirmation of the user
    mcp: true,              // also offered by the mcp server to api keys that may create events
    source: "event_extension",
    describe: argument => `create the event "${argument.title}" on ${argument.date}`,
    run: async (argument, actor) => utility.hook["shared/create"]({ ...argument, created_by: actor.uuid }, "event")
});
```

| Key | Required | What it does |
|---|---|---|
| `name` | yes | Lower case letters, digits and `_`, starts with a letter, 2 to 63 characters. The names of the tools of hubsome are refused |
| `description` | yes | The model decides by it when to call the tool |
| `parameters` | yes | A JSON schema of the type `object` |
| `resource`, `action` | yes | The permission: the resource the tool acts on and `create`, `read`, `update` or `delete`. A user needs the component of the page of the resource, an API key the permission for that action on the resource - checked when the tool is offered and again when it runs. `read` runs without confirmation, the other actions wait for the user to confirm the plan |
| `run(argument, actor)` | yes | Carries the call out. `actor` is `{ kind, uuid, can(resource, action) }`: `kind` is `user` for a user of the backend or `api` for an API key, `uuid` theirs, `can` tells whether they may act on a resource |
| `mcp` | no | `true` offers the tool to the MCP server as well, to API keys with the permission. Off unless set: the tool is offered by the assistant only |
| `personal_data` | no | `true` marks a tool that reads or writes data of people, see [Data policy and personal data](#data-policy-and-personal-data) |
| `source` | no | Who registered it, the code of the extension - `extension` unless set |
| `describe(argument)` | no | For the person who confirms the call: one line, e.g. `delete the page "about"`, or `{ text, change }` with the properties the call sets as `[{ name, value }]` - the plan shows each as a badge. `value` is a text, or `null` for the name alone. Without it the plan shows the name and the arguments |

The tools of hubsome itself are not offered by the MCP server: it has its own for pages, posts and custom resources,
bound to the scope of an API key (see [mcp.md](mcp.md)). The MCP server hands the arguments of a call to the tool as
they come; the tool validates them itself.

## The plan of the assistant

Every answer of the model is handled the same way: its reading calls run at once, its writing calls become the plan.
Once the user answers, the results of all calls go to the model and it goes on - until it answers without a call, or
wants to write again.

```mermaid
sequenceDiagram
    participant U as User
    participant A as Assistant
    participant M as Model
    U->>A: instruction
    A->>M: messages, tools of the role
    M-->>A: answer with tool calls
    A->>A: run reading calls
    A-->>U: plan of the writing calls
    U->>A: confirm or decline
    A->>A: run the calls, or mark them declined
    A->>M: results of every call
    M-->>A: answer
    A-->>U: answer
```

A declined plan is told to the model as declined, and it is told not to try another way. A new instruction while a
plan waits declines the plan. Once the 15 calls of an instruction are used up, the model has to answer; a call over
the limit is answered with an error instead of run. The result of a tool is cut to 20 000 characters.

## System prompts

Every call starts with one system message, made of:

1. the prompt of the active theme: `setting.ai.system_prompt` in its `config.json` (`ThemeConfig`), e.g. the tone of
   the brand,
2. the prompt of the instance, which wins where the two disagree - the model is told so,
3. the language of the answer, if the call names `locale`.

System messages at the start of the call follow and are merged into the same message, as the chat templates of some
local models take a single one. The assistant of the backend and the functions of the backend bring their own
instructions this way. An assistant message without text and without tool calls is left out of what is sent, as some
providers refuse a history that holds one.

## Events and webhooks

Every call records the event `ai_instance.request` on the instance. Its data holds `kind` (`chat`, `embed` or
`test`), `purpose`, `model`, `duration_ms`, `usage`, `finish_reason`, `tool` (the names of the calls the model asked
for) and `error`, if any; `source` and `created_by` of the event are the ones of the call. With **Keep prompts and
answers** the data also holds `prompt` - the newest messages of the call, as many as fit into 20 000 characters - and
`response`, cut to the same length. Events are deleted after `EVENT_RETENTION_DAYS`, at least 31 days, `0` keeps them
forever.

**A webhook never gets the prompt and the answer**: `prompt` and `response` are taken out of the payload of
`ai_instance.request`. Handlers of extensions (`utility.event.on`) get the whole event. Creating, changing and deleting
an instance records `ai_instance.create`, `ai_instance.update` and `ai_instance.delete`; the history of an update
redacts the API key and keeps only a fingerprint of the additional headers.

## Errors

The hooks throw a status error (see `utility.status` in [themes.md](themes.md#the-utility-of-a-listener)) with an HTTP
code and a stable `reason`; the message is for people.

| Reason | Code | Cause |
|---|---|---|
| `ai_messages_missing` | 400 | `ai/chat` or `ai/stream` got no message |
| `ai_prompt_missing` | 400 | `ai/complete` or `ai/structured` got an empty prompt |
| `ai_input_missing` | 400 | `ai/embed` got no text |
| `ai_instance_missing` | 404 | No active instance fits the call, or the named one does not exist |
| `ai_instance_inactive` | 409 | The named instance is not active |
| `ai_instance_restricted` | 403 | The named instance is restricted and does not answer the caller, or no instance is left for them |
| `ai_instance_incomplete` | 422 | The instance has no model, no address (OpenAI-compatible) or no API key (Anthropic) |
| `ai_capability_missing` | 422 | The call needs `tools` or `vision` and the instance does not have it, or `ai/embed` is called on an instance without an embedding model |
| `ai_personal_data_blocked` | 403 | The call holds personal data and the instance is external without **Allow personal data** |
| `ai_budget_exceeded` | 429 | The budget of the instance is used up this month |
| `ai_budget_user_exceeded` | 429 | The budget of the user the call is made for is used up this month |
| `ai_rate_limited` | 429 | The instance took its calls per minute, or the provider answered 429 three times |
| `ai_timeout` | 504 | The provider did not answer within the timeout of the instance, or the call was cancelled |
| `ai_unreachable` | 502 | The provider can not be reached |
| `ai_provider_error` | 502 | The provider answered with an error or without an answer. A busy server (429, 502 to 504) is tried twice more first |
| `ai_refused` | 422 | The provider declined the request for safety reasons (Anthropic and Google) |
| `ai_invalid_answer` | 422 | `ai/structured` got no answer that fits the schema, twice |

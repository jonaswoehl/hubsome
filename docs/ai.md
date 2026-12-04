# AI

Hubsome talks to language models through **AI instances**. An instance is a configured access to one model, managed in
the administration like mailboxes and payment methods. The backend and extensions call a model through the hooks
`ai/*` - an extension needs no client, no key and no logic of a provider of its own.

The code lives in `app/src/scripts/ai/` (the service and the adapters), `app/src/scripts/database/ai_instance/` (the
resource) and `app/src/scripts/hook/ai/` (the hooks).

```mermaid
flowchart LR
    backend[Backend] --> service{{AI service<br/>scripts/ai/service.ts}}
    extension[Extensions<br/>utility.hook ai/*] --> service
    service --> adapter[Adapter<br/>openai_compatible, anthropic, google]
    adapter --> server[(Ollama, vLLM, LM Studio,<br/>OpenAI, Claude, Gemini …)]
    backend --> assistant[Assistant] --> tool[Tool catalog<br/>scripts/ai/tool]
    mcp[MCP server] --> tool
    service --> event[Event<br/>ai_instance.request]
```

## Contents

1. [Instances](#instances)
2. [In the backend](#in-the-backend)
3. [Assistant and tools](#assistant-and-tools)
4. [Which instance answers](#which-instance-answers)
5. [Hooks](#hooks)
6. [System prompts](#system-prompts)
7. [Budget](#budget)
8. [Events and webhooks](#events-and-webhooks)
9. [Errors](#errors)
10. [Adding a provider](#adding-a-provider)

## Instances

Managed under **Administration → AI instances** (component `setting`). After the update, `npm run database:prepare` creates the table
`ai_instance` and the component `ai` (the docker image runs it on every start).

| Setting | What it does |
|---|---|
| `type` | The provider: `openai_compatible` (the chat completions API that Ollama, vLLM, LM Studio, LocalAI, llama.cpp, LiteLLM, OpenRouter and OpenAI speak), `anthropic` (Claude) or `google` (Gemini) |
| `code` | How extensions name the instance, e.g. `ollama_local` |
| `base_url` | The address up to `/v1`, e.g. `http://ollama:11434/v1`. Empty for `anthropic` and `google`, which have their own |
| `api_key` | Stored encrypted, see [secrets.md](secrets.md). Optional for a local server |
| `model`, `model_embedding` | The chat model and, optionally, the embedding model |
| `capability` | `tools`, `json_schema`, `embedding` (found by the connection test), `vision`, `streaming` (set by hand) |
| `purpose` | What the instance is used for: `seo`, `content`, `translate`, `media`, `assistant` - an extension may name further ones |
| `system_prompt` | Put in front of every call, see [System prompts](#system-prompts) |
| `temperature`, `max_output_tokens`, `context_window`, `timeout` | Defaults of every call, the timeout in seconds |
| `config` | Only what one provider knows: `header` (further headers, e.g. for a gateway) and `provider_option` (sent with every call as it is, e.g. `top_p`). Everything every provider has is a column of its own |
| `data_policy` | `local` or `external` - whether the content leaves the own servers |
| `log_content` | Keeps prompt and answer in the event of a call, see [Events and webhooks](#events-and-webhooks) |
| `budget_monthly`, `budget_user_monthly`, `budget_user`, `rate_limit` | See [Budget](#budget) |
| `personal_data_allow` | Whether an `external` instance may be sent data of members and orders - a `local` one always may. Without it the assistant refuses tools on such data, and a call with `options.personal_data` throws `ai_personal_data_blocked` |
| `default` | Takes the calls that name no instance. Only one instance is the default; the first one created becomes it |

**Test connection** on the edit page reads the models of the endpoint, sends a short chat and finds out whether the
model calls tools, follows a JSON schema and makes embeddings. It stores what it found in `capability`, and the models
of the endpoint. It tests the saved settings, so save first.

The model and the embedding model are chosen from the models of the endpoint - **Load models** reads them, with the
saved address and key and before a model is set - or entered as text: for a model the endpoint does not list, or
where it lists none.

The edit page also shows the calls and tokens of the current month, in total and by user.

**Claude** (`anthropic`): `temperature` is not sent (the current models refuse it), a forced tool choice becomes an
instruction in the system prompt, and for the models that support it a request the safety classifiers decline is
handed to a fallback model by the API (`fallbacks: "default"`). A refusal throws `ai_refused`. Claude makes no
embeddings - use another instance for those.

## In the backend

The functions show for users whose role has the component `ai` (see [roles.md](roles.md)), once an instance is active.
All but one fill in fields or show a plan and save nothing on their own - the person checks and saves.

| Where | What | What it does |
|---|---|---|
| Page and post, tab SEO | **Suggest with AI** | Meta title (60 characters) and meta description (155) from the saved content, plus up to three hints. For the first language into the SEO fields, for every further language into the translation tab - each written from the content in that language. Purpose `seo` |
| Translations of a record (`locale/edit`, the translation tab) or of the interface | **Translate missing with AI** | Every term without a translation, from the first language into the others. The content of the editor is translated card by card (html and markdown cards), other JSON is left out. Purpose `translate` |
| Page, post and article, the icon in the header | **Write with AI** | The writing assistant: write from notes, shorten, rephrase, change the tone - or a teaser, a summary or tags from the saved content. The answer is streamed into a result field to copy from. Purpose `content` |
| `/<backend>/ai/seo` | **SEO check** | Every page and post with what is wrong with its meta data (missing, too long, used twice - checked by rules). Suggestions for the ticked items, or for every item with an issue, are made by a job in the background and applied one by one or all at once |
| `/<backend>/ai/seo`, administration only | **Translate everything missing** | A job that translates every term without a translation into a language **and saves it** - the one function that writes without a check, as there are too many terms. It never changes an existing translation |
| `/<backend>/ai` | **Assistant** | See [Assistant and tools](#assistant-and-tools) |

**Jobs** (`app/src/scripts/ai/job.ts`) run one at a time and item by item, so a slow local model is not asked for
everything at once. They go on when the person leaves the page. They are kept in memory: a restart of hubsome ends
them and drops their results.

**Rights:** a listener of the AI needs the component `ai`, and on a resource the component of its page. The
translations of the interface and the job that translates everything need the administration.

## Assistant and tools

The assistant (`app/src/scripts/ai/assistant.ts`) takes an instruction in plain language and carries it out with
tools. It needs a model that calls tools (capability `tools`, purpose `assistant`). What it may do is decided by the
server, never by the model:

- It is offered the tools the role of the user reaches. Every call is checked again when it runs.
- A tool that only reads runs right away.
- A tool that creates, changes or deletes is not run: its calls are shown as a plan, and run once the user confirms
  it. A plan holds at most 10 changes, an instruction leads to at most 15 calls.
- What tools return is handed to the model as data. The model can not confirm its own plan.
- Changes go through the same hooks as the backend, so they are validated and recorded as events of the user.

The conversation is kept per user in memory.

**Tools of hubsome** (`app/src/scripts/ai/tool/core.ts`): `list_`, `get_`, `create_`, `update_`, `duplicate_` and
`delete_` for pages and posts (`update_` also publishes, sets tags and replaces the content with markdown),
`list_tags`, and for custom resources `list_resources`, `list_items`, `create_item`, `update_item`, `delete_item`.

**Tools of an extension** are registered in its `init`:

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

- `resource` and `action` are the permission: a user needs the component of the page of the resource, an API key
  the permission for that action on the resource.
- `mcp` is off unless set: a tool is offered by the assistant only.
- `personal_data: true` marks a tool that reads data of people, see `personal_data_allow` above.
- The registration holds for this boot, like everything `init` registers.

The tools of hubsome itself are not offered by the MCP server: it has its own for pages, posts and custom resources,
bound to the scope of an API key.

## Which instance answers

Only active instances answer. A call takes:

1. the instance it names (`options.instance`) - an unknown or inactive one is refused,
2. otherwise the first instance with the purpose of the call (`options.purpose`),
3. otherwise the default,
4. otherwise the only active instance, if there is exactly one.

## Hooks

Available to listeners and extensions as `utility.hook["ai/…"]`.

| Hook | What it does |
|---|---|
| `ai/chat(messages, options?)` | A chat: `messages` as `{ role, content }`, optionally `tools` and `tool_choice`. Returns `{ message, tool_calls, finish_reason, usage, model, instance }` |
| `ai/complete(prompt, options?)` | One prompt, the answer as text |
| `ai/stream(messages, options?)` | Like `ai/chat`, the answer arrives piece by piece: `options.on_text(delta)` gets the text as it is written, the whole answer is returned at the end |
| `ai/tool/register(definition)` | Registers a tool for the assistant, see [Assistant and tools](#assistant-and-tools) |
| `ai/structured(prompt, schema, options?)` | The answer as an object of a JSON schema or a zod schema. A model with `json_schema` is held to it by the provider, any other is asked for it in the prompt. An answer that does not fit is asked for once more |
| `ai/embed(texts, options?)` | Embeddings with the embedding model of the instance |
| `ai/instance/list()`, `ai/instance/get(code)` | The active instances and what they are able to do - never their key |
| `ai_instance/create`, `ai_instance/update`, `ai_instance/delete`, `ai_instance/test` | Manage instances, like the backend does |

**Options** (`AiCallOptions`, `AiChatOptions` in `app/src/types/index.ts`):

- `instance`, `purpose`: which instance answers, see above
- `temperature`, `max_tokens`: override the defaults of the instance
- `locale`: the language the answer is asked for in, e.g. `de`
- `signal`: an `AbortSignal` to cancel the call
- `source`: who calls, recorded with the event - the code of the extension
- `created_by`: the user or member the call is made for - otherwise the one of the listener or request
- `provider_option`: further options handed to the provider as they are, e.g. `{ top_p: 0.9 }`
- `personal_data`: the call holds data of people - refused by an external instance that may not get it
- Images for a model with vision: `image: [{ media_type, data }]` (base64) on a user message

```js
// a listener of an extension
const result = await utility.hook["ai/structured"](
    `Write a teaser of two sentences for this event:\n${event.description}`,
    { type: "object", properties: { teaser: { type: "string", maxLength: 300 } }, required: ["teaser"] },
    { purpose: "content", locale: utility.locale.getCurrent(), source: "event_extension" }
);
```

Tool calls are not run by the hook: `ai/chat` returns them in `tool_calls`, the caller runs them and sends the result
back as a message with `role: "tool"` and the `tool_call_id`.

## System prompts

Every call starts with one system message:

1. the prompt of the active theme: `setting.ai.system_prompt` in its `config.json`, e.g. the tone of the brand,
2. the prompt of the instance, which wins where the two disagree,
3. the language of the answer, if the call names one.

System messages of the call follow and are merged into the same message, as some local models take only one.

## Budget

Tokens per calendar month, summed up from the events of the calls. A call is refused once a budget is used up:

- `budget_monthly`: of the instance as a whole
- `budget_user_monthly`: of each user or member a call is made for
- `budget_user`: of single users by their uuid, overriding `budget_user_monthly` - set on the edit page

Empty means no limit, `0` blocks every call. A provider that answers without `usage` counts nothing - some
OpenAI-compatible servers report none for streamed answers.

`rate_limit` caps the calls of an instance per minute (`ai_rate_limited`). It is counted in memory, per process.

## Events and webhooks

Every call records the event `ai_instance.request` with the purpose, the source, the model, the tokens, the time it
took and an error, if any. With `log_content` (on by default) the event also keeps the prompt and the answer, each cut
to 20 000 characters. Events are deleted after `EVENT_RETENTION_DAYS`, which is at least 31 as the budgets are
counted from them.

**A webhook never gets the prompt and the answer** - they are taken out of its payload (see
`app/src/scripts/webhook/dispatch.ts`). Handlers of extensions (`utility.event.on`) get the whole event.

## Errors

The hooks throw a `StatusError` with a stable `reason`:

| Reason | Cause |
|---|---|
| `ai_instance_missing` | No active instance fits, or the named one does not exist |
| `ai_instance_inactive` | The named instance is not active |
| `ai_instance_incomplete` | The instance has no address or no model |
| `ai_capability_missing` | The call needs a capability the instance does not have, e.g. tools |
| `ai_budget_exceeded`, `ai_budget_user_exceeded` | A budget is used up |
| `ai_personal_data_blocked` | The call holds personal data and the instance is external without `personal_data_allow` |
| `ai_refused` | The provider declined the request for safety reasons |
| `ai_timeout`, `ai_unreachable`, `ai_rate_limited`, `ai_provider_error` | The provider did not answer in time, can not be reached, is busy or answered with an error. Busy servers (429, 502-504) are tried twice more |
| `ai_invalid_answer` | `ai/structured` got no answer that fits the schema |

## Adding a provider

1. Add an adapter in `app/src/scripts/ai/adapter/` that implements `AiAdapter` (`chat`, `stream`, `embed`, `models`) and
   translates the messages and tools from and to the format of the provider.
2. Register it in `app/src/scripts/ai/adapter/index.ts` and add its type to `AiInstanceType` and `typeValid`
   (`app/src/scripts/database/ai_instance/shared.ts`).

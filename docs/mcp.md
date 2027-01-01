# The MCP server

This document is for administrators who connect an AI agent to their instance and for developers who build tools
for it. It covers what the MCP server is, how a client connects, how agents discover it, which tools it offers, what
a tool may reach and what to expect in the history. The keys it uses are the API keys of [api.md](api.md); the
assistant of the backend and the tools of extensions are in [ai.md](ai.md#registering-tools).

## Contents

- [What it is](#what-it-is)
- [Connecting](#connecting)
- [Discovery](#discovery)
- [Tools](#tools)
- [Scope and rights](#scope-and-rights)
- [A key acting for a member](#a-key-acting-for-a-member)
- [A call](#a-call)
- [History and events](#history-and-events)
- [Limits and not yet](#limits-and-not-yet)

## What it is

hubsome serves a server of the Model Context Protocol (MCP) at `/mcp`. An AI agent (Claude, an IDE, an automation
that speaks MCP) connects to it with an API key and gets tools to list, read, create, change and delete pages, posts
and the items of the custom resources with their images, plus the tools extensions open to it. Every tool acts within the rights of the
key, like a request of the API. The server reports itself as `hubsome` with the version of the instance.

## Connecting

- **Endpoint:** `POST /mcp`, Streamable HTTP. The server is stateless: no session id, every request stands on its
  own, and the answer is JSON (no event stream).
- **Authentication:** `Authorization: Bearer <token>` with a token of an active API key with the global permission
  Read, as for the API. There is no switch on the key for the MCP: every such key with a token can connect, and gets
  the tools of its resources. A refused key is answered with 401 or 403 and `{ "status": "error", "error", "code" }`.
- **Rate limits:** the same as the API, counted together with it - the rate limit of the key per address (a key acting
  for a member per key) and the slow-down per address, see [api.md](api.md#rate-limits). A request over the limit is
  answered with 429.
- `GET /mcp` and `DELETE /mcp` answer 405.
- The body is limited like every request (`APP_BODY_LIMIT`).

A generic configuration for an MCP client that takes a URL and headers:

```json
{
    "mcpServers": {
        "hubsome": {
            "type": "streamable-http",
            "url": "https://example.com/mcp",
            "headers": {
                "Authorization": "Bearer <token>"
            }
        }
    }
}
```

Set up a key for the agent under Settings → API, as in [api.md](api.md#setting-up-a-key): switch on the resources
it may touch with the actions it needs, keep Unpublished items off unless it manages drafts, and give the token to the
client only.

## Discovery

Two documents tell agents where the server is. Both are switched on under Settings → Core → SEO & AI, card AI agents:

| Document | Switch | What |
|---|---|---|
| `/.well-known/ai-catalog.json` | Enabled (the catalog) | The AI artifacts of the website: its `/llms.txt`, if that is enabled, and the MCP server, if listed. With the catalog off: 404 |
| `/.well-known/mcp/server-card.json` | List the MCP server | The server card: protocol version, name and version of the server, the transport (`streamable-http`, the endpoint `<root url>/mcp`), the capability `tools`, and that a bearer is required. Not listed: 404 |

Both are served to every origin and cached for an hour. Listing the server tells the world that `/mcp` exists; a token
is still required to use it, so an instance that does not want that known leaves the switch off. The settings are
`setting.core.seo.ai.catalog.active` and `setting.core.seo.ai.catalog.mcp`.

## Tools

The tools are built for the key when it connects, so the list of tools is the list of what the key may do: the tools
of a resource are offered when it is switched on for the key with Read, and a tool that writes only when the key has
the permission of its action, globally and on the resource. A key that reaches nothing gets no tools, and its
`tools/list` is answered as an unknown method.

**Pages and posts**

| Tool | Parameters |
|---|---|
| `list_pages` | `published_only` |
| `get_page` | `uuid` or `slug` |
| `create_page` | `slug`, `title` (required), `description`, `content`, `meta_title`, `meta_description`, `published`, `restricted`, `tag` |
| `update_page` | `uuid` (required) and any of the above; only the given fields change |
| `delete_page` | `uuid` |
| `list_posts` | `published_only`, `featured_only` |
| `get_post` | `uuid` or `slug` |
| `create_post` | `slug`, `title` (required), `excerpt`, `content`, `meta_title`, `meta_description`, `published`, `restricted`, `featured`, `published_at`, `tag` |
| `update_post` | `uuid` (required) and any of the above; only the given fields change |
| `delete_post` | `uuid` |
| `list_tags` | none; offered when the key may read tags |

`tag` is a list of uuids of tags, as `list_tags` gives them. It replaces the tags of the item, an empty list removes them;
left out, an update keeps the tags, and always the collections, policies and authors. A uuid that is no tag is refused.

A list gives a summary per item (uuid, slug, title, published, restricted, url, dates; a post also featured and its
excerpt as html; `cover` is the path of its cover or `null`), a get the full item with its content, tags, collections,
its images (`media`) and, for a post, its authors. `content` is
a list of blocks of the editor, `[{ "type", "data" }]`: `type` is one of the cards of hubsome (html, markdown,
markdown-wysiwyg, json, mermaid, separator, image, callout, faq, button, embed, list, section, columns, tabs, …) or a
card of an extension (`<extension>/<name>`), `data` the text of the card or, for a card with fields, the JSON of their
values. The description of each tool spells this out for the model. See [content.md](content.md).

**Custom resources**: `list_<code>` (`offset`, `limit` from 1 to 1000, default 100; the answer is
`{ items, total, more }`), `get_<code>` (`uuid` or `slug`), `create_<code>`, `update_<code>` (`uuid` and the fields
given) and `delete_<code>` for every custom resource of the data model (a `-` or other sign in the code becomes `_`). The parameters of create and update are generated from the fields of the resource, plus `slug`,
`page_uuid`, `sitemap_exclude` and `published`:

| Field type | Parameter |
|---|---|
| `decimal`, `decimal_precise` | number |
| `integer` | integer |
| `boolean` | boolean |
| `select` | one of its options |
| `multi_select` | a list of uuids, or of `{ uuid, data }` with the data of the link |
| `media`, `multi_media` | left out: images are set with `set_item_media`, see below |
| a field excluded from the API | left out |
| everything else (text, html, editor, json, date, color, a relation, …) | string |

A required field is required for create and optional for update. The description of a field becomes the description
of the parameter, with the resource a relation points at.

**Media**: three tools for the images of all resources. An image is part of its item, so listing needs the permission
Read, setting and deleting one both need Update as well.

| Tool | Parameters |
|---|---|
| `list_media` | `resource`, `uuid` (needs `resource`), `type`, `asset`, `offset`, `limit` from 1 to 1000, default 100 |
| `set_item_media` | `resource`, `uuid`, `type`, `source` (all required). The image there is is replaced, a `multi_media` field gets one more |
| `delete_item_media` | `resource`, `uuid`, `type` (required), `name` (required for a `multi_media` field: which of its images) |

- **`type`** is `cover` for a page or a post, `avatar` for an item of a custom resource, or the code of a field of the
  type `media` or `multi_media` that is not excluded from the API.
- **`source`** is a path on this website - an asset of the theme (`/assets/…`) or a media (`/media/…`, of an item the key
  reaches; of a size the original is taken) -, a public `http(s)` URL or a data URI (`data:image/png;base64,…`, within
  `APP_BODY_LIMIT`). An address that is not public is refused, redirects included. JPEG, PNG, WebP, GIF, SVG and AVIF up
  to 25 MB are taken and stored in all sizes, HEIC is not.
- **`list_media`** answers `{ items, total, more }`, an entry per item with an image: `{ resource, uuid, media }`, `media`
  holding the `name` and `path` of each image by type. With a `uuid` it is that one item, also without an image: the
  types it has none of are empty lists. With `asset: true` it lists the images of the theme instead, as `{ path }`. A
  `path` is taken as `source`. Only items the key reaches are listed, without the properties it does not get.
- **The answer** of the other two is `{ uuid, media }`: the images of the item by type, each with its `name`, `url` and
  `size` - the same as `media` of a get. Setting is recorded as the event `media/create`, deleting as `media/delete`.
- An image card in the content is not touched: to turn one into the cover, set its `src` as the cover, then update the
  content without the card.

**Tools of extensions**: a tool an extension registers with `mcp: true` (see
[ai.md](ai.md#registering-tools)) is offered to a key that has the resource of the tool switched on with the
permission for its action. Its parameters are handed to the model with the JSON schema of the tool in their
descriptions; the tool checks what it is given itself. A tool for any resource (`resource: "*"`) is not offered. The
tools of hubsome's own assistant are not offered either: the MCP has its own, bound to the key.

## Scope and rights

A tool reaches exactly what the key reaches through the API:

- **Resources and actions.** A tool runs only if its resource is switched on for the key and the key has the permission
  for its action (read for list and get, create, update, delete) globally and on the resource - the same check as the
  API. A tool the key may not run is not offered.
- **Items.** Lists, gets, updates and deletes see the items within the item list and the filter query of the key,
  and without the switch Unpublished items the published ones only, see
  [api.md](api.md#published-and-unpublished-items). An item outside is not found, also when it is asked for by slug.
- **Fields.** Every answer runs through the field settings of the key (Exclude or Include only, per resource or
  global) and loses the internal fields, every field named like a secret (on every level, as in the API) and the
  fields excluded from the API.
- **Refusals** are answered as the result of the tool with `isError` and the text `<status> <code>: <message>`, e.g.
  `403 permission_missing: …`, `404 not_found: project … not found` or `422 field_not_writable: …`, the same codes as
  the API.
- **No markup of its own.** A key without Administration is not trusted with markup: html in blocks is cleaned, a
  `{{` is stored escaped, and cards that hold code or templates are refused. The MCP has no tools for the
  administration, settings, themes, backups, users or API keys, whatever the key has.
- **No confirmation.** A writing tool runs as soon as the agent calls it. The plan the assistant of the backend shows
  before a change is a thing of the backend; here the key is the permission.
- **A key acting for a member** gets other tools, see [below](#a-key-acting-for-a-member).

## A key acting for a member

A key with a member under Personalization (`resource` and `resource_uuid`, see
[api.md](api.md#a-key-acting-for-a-member)) is answered as that member, as the member API answers it: an app or an
agent of the member reaches the member's own data and nothing else.

- **Signed in as the member.** The member has to exist and be active, and their business as well; otherwise every
  request is refused with 403.
- **Tools.** For every resource the member access rules open to members (see [member-access.md](member-access.md)) and
  that is switched on for the key with Read: `list_<code>` (`offset`, `limit` up to 1000, `updated_since`; the answer
  is `{ items, total, more }`) and `get_<code>` (`uuid`). `create_<code>`, `update_<code>` and `delete_<code>` only
  where the rules open the action to members and the key has the permission for it. The parameters of a custom resource
  are made of its fields as above; a resource of hubsome (e.g. `member`) takes its fields as `data`.
- **The same checks as the member API.** Each call runs through the functions of the member API: the conditions of the
  rule per item, the fields a member may read and write, every relation written has to point at something the member
  may read, the validators of the extensions. Of that, only what the key reaches: its item lists, its filter query,
  the switch Unpublished items and its field settings.
- **Writes only where the rule opens them.** A tool to create, change or delete is offered where hubsome can write the
  resource for a member, the rule has a condition for the action and the key the permission. Pages and posts, for
  example, are read as the frontend shows them to the member, never written.
- **No tools of extensions and none for images.** They would act as the key, not as the member.
- **Refusals** are answered as the result of the tool with `isError` and the text `<status> <code>: <message>`, e.g.
  `404 not_found: project … not found` or `422 field_not_writable: …`, the same codes as the member API.
- **History.** What the agent writes is recorded with the member as the one who made it.

## A call

```mermaid
sequenceDiagram
    participant Agent
    participant Client as MCP client
    participant Server as POST /mcp
    participant Tool
    participant Hook
    Client->>Server: initialize, tools/list (bearer)
    Server-->>Client: the tools of the key
    Agent->>Client: update_page {uuid, title}
    Client->>Server: tools/call (bearer)
    Server->>Server: key active? global Read? rate limit?
    Server->>Tool: resource on? permission, globally and on the resource? item reachable?
    Tool->>Hook: page/update as the key
    Hook-->>Hook: validate, record event page.update, webhooks
    Hook-->>Tool: the page
    Tool-->>Client: the page after the field settings
    Client-->>Agent: result
```

## History and events

A change made with a tool goes through the same hooks as a change made in the backend or through the API. It appears
in the history as an event of the resource (`page.create`, `post.update`, `<code>.delete`, …) and fires the webhooks
subscribed to it, see [operations.md](operations.md). An image set or deleted is an event of its item
(`post.media.create`, `post.media.delete`). Every write - create, update and delete - names the key as the
one who made it, or, for a key acting for a member, the member. There is no event for the MCP call itself, and a call
that only reads leaves no trace.

## Limits and not yet

- **Articles and the rest.** Only pages, posts and custom resources (and, for a key acting for a member, the resources
  the member access rules open) have tools; articles, tags, members and the other
  resources of hubsome are reached through the API or through the tools of an extension.
- **Confirmation.** None, see above.

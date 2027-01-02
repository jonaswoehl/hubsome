# Helpers

The Handlebars helpers a theme can use in its views, layouts and partials. The same helpers work in the content of
pages and posts and in email templates. This is the reference for theme developers; how helpers, listeners and async
blocks fit together is in [themes.md](themes.md). A theme adds helpers of its own as named exports of
`helpers/index.js`; one with the same name as a helper of hubsome overrides it.

The helpers `activeNavGroup`, `activeNavItem`, `aiAvailable`, `can`, `countItems`, `extendedFilter`, `memberAccess`,
`parentOverwrite`, `resourceIcon`, `terminology` and `urlPublic` serve the views of the backend only: for a
transition they still work in a theme, but log a warning the first time they are used, and they will be removed.

## Contents

1. [Query syntax](#query-syntax)
2. [Content and text](#content-and-text)
3. [Formatting](#formatting)
4. [Data](#data)
5. [Media and assets](#media-and-assets)
6. [Session and access](#session-and-access)
7. [Async](#async)
8. [Misc](#misc)

## Query syntax

`foreach`, `filter`, `get` and the `filter` option of `media` share one query language: `key:value` pairs separated
by `,`, e.g. `published:true,tag.slug:news`. Dots reach nested keys.

| Operator | Meaning |
|---|---|
| `:` | equals (loose) |
| `::` | equals (strict) |
| `!:`, `!::` | not equal (loose, strict) |
| `>`, `<`, `>:`, `<:` | greater, less, greater or equal, less or equal |
| `:REGEX:` | matches a regular expression |

Casts wrap a value: `TYPE_DATE(…)`, `TYPE_INT(…)`. Methods wrap a pair: `Some(tag.slug:news)` matches when any item
of an array matches. `query_separator` changes the separator when values contain commas.

```hbs
{{#foreach page filter="published:true,created_at>:TYPE_DATE(2025-01-01)" sort="created_at:descending" limit=5}}
    <a href="{{url}}">{{title}}</a>
{{else}}
    <p>Nothing yet.</p>
{{/foreach}}
```

## Content and text

| Helper | Arguments | Hash options | Block/inline | What it does |
|---|---|---|---|---|
| `localize` | `term`, optional locale code | `locale-<code>` (a translation per language), `value-<name>` (values for `{name}` placeholders), `default` (a translation for the requested language only) | inline | Translates a term written in the default language into the language of the request. An unknown term is added to the dictionary of the website, inline translations are written there too, so they can be edited in the backend |
| `string` | `method`, `value` | `substring`: `start`, `end`. `replace`: `selector` (a regular expression), `replacement`. `split`: `substring`. `slice`: `from`, `to`. `limit`: `length`, `type="word"`, `prefix`, `suffix`. `encode`: `format="base64"`. `safe_string=true` returns the result unescaped | inline | String methods, plus `uppercase`, `lowercase` and `raw` (escaped, with line breaks kept). Not yet: `encode` does not work, it answers the string itself |
| `concat` | any number of values | - | inline | Joins its arguments, falsy ones left out |
| `timeAgo` | a date | - | inline | "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", and the date itself from a week on |
| `readingTime` | a text or html, e.g. `html` of a post | `words_per_minute` (200 by default) | inline | The minutes it takes to read the text, rounded up: markup and Handlebars expressions are left out, at least 1 for a text with a word, nothing for an empty one, so a block skips it: `{{#with (readingTime html) as |minutes|}}{{localize "{minutes} min read" value-minutes=minutes}}{{/with}}` |
| `link` | `slug` | - | block | A link to the page with that slug, filled in by the client runtime. Outputs an error text when no page has the slug |
| `itemUrl` | `uuid` | - | inline | The address of a page, a post or an item with a slug and a page (an article, a business, a member, an item of a custom resource) in the language of the request - for the value of a card field of type `link`. `#` when it is gone or not online |
| `insert` | `target` | `overwrite=true` | block | Collects the block for `insert.<target>` of the layout, e.g. `head`, `script`, `style`, `overlay`. Repeated blocks are appended, `overwrite` replaces them |
| `render` | `html` | `context` (another context), `merge_context=true` (merged into the root) | inline, triple-stash | Renders a string as a template with the root context |
| `exception` | `code` (404 by default), `message` | - | inline | Throws a status: the page is answered as the status page with that code |

## Formatting

| Helper | Arguments | Hash options | Block/inline | What it does |
|---|---|---|---|---|
| `format` | `method`, `format`, `value` - or `method`, `value` for `number` and `json` | `decimal` (`number`, `currency`; 2 by default). `raw=true` (`file_size`, `time`: the number without its unit). `timezone` (`date`; else the time zone the browser reported, else the one of the instance). `output="base64"` and the options of the renderer such as `level` and `margin` (`barcode`) | inline | `number` (`1.234,56`), `currency` (`eur`), `file_size` (`kb`, `mb`, `gb`, `auto`), `date` (a format such as `dd.mm.yyyy`), `time` (`ms`, `s`, `min`, `h` of milliseconds), `uri` (`encode`, `decode`, `encode_component`, `decode_component`), `barcode` (a type such as `CODE128`, or `QR`; needs `output="base64"` and answers a data URL), `json` (indented), `percent` (`0.25` gives `25 %`), `color` (`rgb` of a hex color). An invalid value renders nothing |
| `math` | `"round"`, `value` | `decimal` (required) | inline | Rounds to that many decimals. `round` is the only method |
| `calculate` | operands and operators as separate arguments, e.g. `price "*" quantity`, or one expression | `decimal` (rounds to that many decimals, as text), `round="down"` | inline | The result of an arithmetic expression. Only numbers, `+ - * / %`, parentheses and signs are allowed; anything else gives nothing, so a value a visitor entered can not do harm |
| `date` | `method`, `value` | `by` (`day`, …), `from`, `to` | inline | `new` (`now`, `last_month`, `next_month`), `group` (items grouped by their date, `by` - every day of the month of the first item, in the time zone of the instance), `sort` (dated items into the steps from `from` to `to`, a step without items has a `value_average` of 0), `relative` (`start`, `end`, `target`: the position of a date between two others, 0 to 1) |

## Data

| Helper | Arguments | Hash options | Block/inline | What it does |
|---|---|---|---|---|
| `foreach` | a list, or an object (its values) | `filter` (a query), `sort` (`key:ascending` or `key:descending`), `limit`, `query_separator` | block with `else` | Renders the block for every item with `@index`, `@first`, `@last` and `@key`; the `else` block when nothing is left |
| `filter` | list, query | `output` (`first`, `last`), `query_separator` | both, `else` | The items matching a query, or one of them |
| `get` | list - or the name of a key of the root -, query | `key` (a value of the match) | both, `else` | The first item matching the query |
| `search` | list, term | `fields` (comma separated, dots for nested keys) | inline | The items containing the term, case insensitive, in every string or number of their first level or only in `fields`. Always a list |
| `sort` | list, `by_day`, `full_month_by_day`, `past_days_by_day` or a query such as `title:ascending` | `by` (the date property, `created_at` by default) | inline | Groups dated items by day, or sorts by the query |
| `paginate` | list | `limit`, `page` (1-based, an invalid one is the first), `sort` | both | The block gets `current` (the items of the page), `meta` (the figures) and `page` (the pages to link) |
| `lookupArray` | list, key, value | - | both | The first item whose key has the value |
| `array` | `method`, list, further values for `from` and `concat` | `index` (`at`, `filter`), `fill` (`new`), `key` and `match` or `regex` (`some`, `filter`, `findIndex`, `includes`), `separator` (`join`), `key` with dots (`sum`) | inline | `at`, `new` (a list of that length), `length`, `some`, `filter`, `findIndex`, `includes`, `join`, `sum`, and `from` and `concat`, which build a list of their arguments (`concat` drops empty ones) |
| `object` | `"keys"`, object | `output="length"` | inline | The keys of an object, or their number |
| `property` | an item or a resource code | - | inline | The identifying field of the resource: `name` for articles, files, countries, units and genders, `first_name` and `last_name` for members, the `identifier` of a custom resource |
| `has` | `a`, operator, `b` | - | both | Compares with `==`, `===`, `!=`, `!==`, `<`, `<=`, `>`, `>=`, `&&`, `\|\|` or `regex`. As a subexpression it returns a boolean |
| `ternary` | condition, `a`, `b` - or `a`, `b` | - | inline | `a` or `b` by the condition; with two arguments `a` when it is truthy, else `b` |
| `typeOf` | value | - | inline | The type of a value |
| `instanceOf` | item, optional resource code | `type` (`alias`: the alias of a custom resource, `prefer_alias`: the alias if there is one) | both | With a resource: whether the item is of it. Without: the resource code of the item |
| `set` | name, value - or name alone as a block | `this` (the object to write into, e.g. `@root`) | both | Writes a value into the current context, as a block the rendered block. Dots write nested keys |
| `issuer` | identifier, resource | - | inline | The name of whoever created or changed a record: `issuer created_by created_by_resource` |

## Media and assets

| Helper | Arguments | Hash options | Block/inline | What it does |
|---|---|---|---|---|
| `media` | - | `type` (`avatar`, `banner`, `cover`, `favicon`, `thumbnail`, `custom`, or the code of a media field), `size` (`s`, `m`, `l`, `original`: the file without a size suffix, of `name` for custom media), `format` (`webp`, `png`, `jpg`), `as` (`url`, `object`, `uuid`, `exists`, `base64`, `picture_element`, `source_element`), `output` (`array`, `first`, `index` with `at`), `filter` (a query on the files), `path` and `recursive` (custom media in a folder, with `recursive` the folders below it as well), `media_breakpoint` (`width`, `height` for source elements; `picture_element` and `source_element` are made of all matches, a single one as well), `context` (the item to read; else the current one, else the rendered item), `resource` with `resource_uuid` (an item by uuid) | both, `else` | The URL of a media of an item, or the object with `uuid`, `name`, `url`, `size.s/m/l`, `created_at`. The block form gets the object, the `else` block when there is none. A `multi_media` field always returns a list and takes `as` `url`, `object`, `uuid` or `exists` only |
| `asset` | a path below `assets/` | `format` (`base64`, `cid`), `data_string` (the mime type of the data URL, e.g. `font/ttf`) | inline | The URL of a file of the theme with its version, with `base64` the file as a data URL. `format="cid"` embeds an image in a mail, as `<img src="{{asset "logo/mail.png" format="cid"}}">`: hubsome attaches the file when it sends the mail, so it shows without loading anything from the website. Only for the `src` of an image in a mail |
| `svg` | a path below `assets/`, or `/media/…` | `id`, `class`, `style`, `data-*` | inline, triple-stash | Inlines an SVG with these attributes |
| `avatar` | - | `size` (`s`, `m`, `l`), `first_initial`, `last_initial`, `update=true` (the button that opens the upload, for the backend) | inline, triple-stash | The image of the item in that size, or the initials |

## Session and access

| Helper | Arguments | Hash options | Block/inline | What it does |
|---|---|---|---|---|
| `access` | item, or `"policy:<uuid or code>"` | - | inline | Whether the visitor passes the policies of the item, or the one policy named (an unknown policy lets nobody pass, an inactive one everybody) |
| `consent` | the code of a script | - | both | Whether the visitor consented to the script with that code; as a block, renders it only then |
| `on` | event, listener | `target`, `target_scope="document"`, `timeout`, `interval`, `once`, `alias`, `for`, `of`, `type="transfer"`, `option-<key>` | inline | Binds an event of the element to a listener, see [Listeners](themes.md#listeners). Outputs nothing when the listener does not exist |

## Async

| Helper | Arguments | Hash options | Block/inline | What it does |
|---|---|---|---|---|
| `api` | a route below `/api` | `query-<key>` (the query or body), `method` (`get` by default), `loading=true` (a visible placeholder) | block with `else` | Calls an endpoint of hubsome or of an extension and renders the block with the result; the `else` block with `@error` when it throws |
| `fetch` | a URL | `query-<key>`, `header-<name>`, `method`, `ignore_null=true` (leaves out empty query values), `loading=true` | block | Fetches JSON and renders the block with it; `@raw` holds the JSON text, `@error` an error |
| `extension` | the code of an extension, the name of an export | `option-<key>` (the options of the export), `async=true` (awaits the result), `loading=true` | block | Calls the export and merges its result into the context of the block, see [Exports for templates](extensions.md#exports-for-templates) |
| `async` | - | `loading=true` | block | Defers a block: the placeholder first, the rendered block over the socket |

In the first render of every async block `@loading` is `true`. See [Async blocks](themes.md#async-blocks).

## Misc

| Helper | Arguments | Hash options | Block/inline | What it does |
|---|---|---|---|---|
| `debug` | value | - | inline | Logs the value on the server and outputs it as JSON without indentation. For development only |
| `paypal` | `script`, `button_article`, `button_cart` or `button_subscription` | `payment_method_uuid`, `intent`, `uuid`, `query_selector`, `plan_id`, `custom_id`, `listener`, `error_text`, `layout`, `color`, `shape`, `label` | inline | The PayPal SDK and buttons, see [commerce.md](commerce.md) |
| `stripe` | `button_article`, `button_cart` or `button_subscription` | `uuid`, `article_uuid`, `text`, `class`, `payment_method_uuid`, `error_text` | inline | A button that sends the buyer to the checkout of Stripe, see [commerce.md](commerce.md) |

# Resources

<!-- generated from the code of hubsome by docs/resources.mjs - change resources.json next to it or the code, not this file -->

Every resource of hubsome in one place: what it is, where it lives in the backend, which fields it has, how the API, the template context and member access rules reach it, which hooks change it and which events it records. The guides explain how the resources work together; this reference is for looking one up.

This document is generated from the code of hubsome with every release, so it always matches the version it ships with. Custom resources of an instance are not listed: their fields are the ones set up in the backend, on top of those of their template.

## Contents

1. [Reading an entry](#reading-an-entry)
2. [Content](#content)
3. [Commerce](#commerce)
4. [Members and access](#members-and-access)
5. [Administration](#administration)
6. [Kept by hubsome](#kept-by-hubsome)

## Reading an entry

- **Code:** the name of the resource in the API, in hooks, events and member access rules.
- **In the backend:** where it is managed, and the component of a role that opens it (see [roles.md](roles.md)).
- **API:** the endpoint for API keys and the actions it offers - a key still needs the permission of each (see [api.md](api.md)).
- **Themes and members:** whether its items reach the template context and the member API (see [member-access.md](member-access.md)).
- **Linked to:** the fields that hold other items - read and written with the item, as lists of uuids.
- **Hooks:** what listeners and extensions call to change it; the ones marked with \* record an event. Their signatures and what they do are in [hooks.md](hooks.md).
- **Events:** what a webhook can subscribe to (see [integrations.md](integrations.md#webhooks)).
- **Fields:** the columns of its table. Fields set up in the backend come on top. "Never in an answer of the API" marks a secret, which the history of the events redacts as well.

## Content

[Pages](#pages) · [Posts](#posts) · [Collections](#collections) · [Tags](#tags) · [Navigations](#navigations) · [Sections of a navigation](#sections-of-a-navigation) · [Variables](#variables) · [Files](#files) · [Templates](#templates) · [Fields](#fields) · [Custom resources](#custom-resources) · [Items of a custom resource](#items-of-a-custom-resource) · [Translations](#translations) · [Share links](#share-links) · [Scheduled publications](#scheduled-publications) · [Versions](#versions)

### Pages

A page of the website: its content as cards of the editor, its meta data and the switches for publishing, signing in, search and the sitemap.

- **Code:** `page`
- **In the backend:** Contents → Pages - component `page`
- **Guide:** [content.md](content.md#pages)
- **API:** `/api/page` - create, read, update, delete
- **Themes and members:** Open for reading: themes and members see the items that are visible to them. Only published items leave the backend.
- **Linked to:** `collection` ([Collections](#collections)), `tag` ([Tags](#tags)), `policy` ([Policies](#policies))
- **Hooks:** `page/create`\*, `page/delete`, `page/initialize`, `page/update` - [in detail](hooks.md#pages)
- **Events:** `page.create`, `page.update`, `page.delete`, `page.media.create`, `page.media.delete`, `page.share.create`, `page.share.update`, `page.share.delete`, `page.publication.schedule`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `slug` | text, up to 50 |  | required, unique |
| `title` | text |  | translated |
| `description` | cards of the editor |  | translated, served with its html as `description_html`, its css and js as `description_css` and `description_js` |
| `content` | json |  | translated |
| `meta_title` | text |  | translated |
| `meta_description` | text |  | translated |
| `published` | boolean | `false` |  |
| `restricted` | boolean | `false` |  |
| `default` | boolean | `false` |  |
| `search_exclude` | boolean | `false` |  |
| `sitemap_exclude` | boolean | `false` |  |
| `param_allow` | boolean | `false` |  |
| `config` | json |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `published_at` | date and time |  |  |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Posts

An article of a blog or news section: a page with an author, an excerpt, a publication date and a flag for featured posts.

- **Code:** `post`
- **In the backend:** Contents → Posts - component `post`
- **Guide:** [content.md](content.md#posts)
- **API:** `/api/post` - create, read, update, delete
- **Themes and members:** Open for reading: themes and members see the items that are visible to them. Only published items leave the backend.
- **Linked to:** `collection` ([Collections](#collections)), `policy` ([Policies](#policies)), `tag` ([Tags](#tags)), `author` ([Members](#members))
- **Hooks:** `post/create`\*, `post/delete`, `post/update` - [in detail](hooks.md#posts)
- **Events:** `post.create`, `post.update`, `post.delete`, `post.media.create`, `post.media.delete`, `post.share.create`, `post.share.update`, `post.share.delete`, `post.publication.schedule`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `slug` | text, up to 50 |  | required, unique |
| `title` | text |  | translated |
| `excerpt` | cards of the editor |  | translated, served with its html as `excerpt_html`, its css and js as `excerpt_css` and `excerpt_js` |
| `content` | json |  | translated |
| `meta_title` | text |  | translated |
| `meta_description` | text |  | translated |
| `published` | boolean | `false` |  |
| `restricted` | boolean | `false` |  |
| `featured` | boolean | `false` |  |
| `search_exclude` | boolean | `false` |  |
| `sitemap_exclude` | boolean | `false` |  |
| `param_allow` | boolean | `false` |  |
| `config` | json |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `published_at` | date and time |  |  |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Collections

A directory of the address of pages or posts. Its slug becomes a segment of the address of every page in it, and its policies guard them.

- **Code:** `collection`
- **In the backend:** Settings → Collections - component `setting`
- **Guide:** [content.md](content.md#collections-and-addresses)
- **API:** `/api/collection` - create, read, update, delete
- **Themes and members:** Closed until member access rules open it. Only published items leave the backend.
- **Linked to:** `policy` ([Policies](#policies))
- **Hooks:** `collection/create`\*, `collection/delete`\*, `collection/update`\* - [in detail](hooks.md#collections)
- **Events:** `collection.create`, `collection.update`, `collection.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `slug` | text, up to 50 |  | required, unique |
| `type` | text, up to 50 |  | required |
| `default` | boolean | `false` |  |
| `published` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Tags

A label of pages, posts and articles. An internal tag selects a view or a layout of the theme, a published one can be shown on the website.

- **Code:** `tag`
- **In the backend:** Settings → Tags - component `page` or `post` or `article`
- **Guide:** [content.md](content.md#tags)
- **API:** `/api/tag` - create, read, update, delete
- **Themes and members:** Closed until member access rules open it. Only published items leave the backend.
- **Hooks:** `tag/create`\*, `tag/delete`\*, `tag/update`\* - [in detail](hooks.md#tags)
- **Events:** `tag.create`, `tag.update`, `tag.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `slug` | text, up to 50 |  | unique |
| `name` | text, up to 50 |  | required, unique, translated |
| `description` | cards of the editor |  | translated, served with its html as `description_html`, its css and js as `description_css` and `description_js` |
| `internal` | boolean | `false` |  |
| `published` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Navigations

A menu of the website, looked up by the theme with its code. It holds sections, and the sections hold pages and posts.

- **Code:** `navigation`
- **In the backend:** Settings → Navigation - component `setting`
- **Guide:** [content.md](content.md#navigations-and-sections)
- **API:** `/api/navigation` - create, read, update, delete
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Linked to:** `section` ([Sections of a navigation](#sections-of-a-navigation))
- **Hooks:** `navigation/create`\*, `navigation/delete`\*, `navigation/initialize`, `navigation/update`\* - [in detail](hooks.md#navigations)
- **Events:** `navigation.create`, `navigation.update`, `navigation.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `code` | text, up to 50 |  | required, unique |
| `type` | text, up to 50 |  | required |
| `name` | text, up to 50 |  | required, unique |
| `title` | text, up to 255 |  | translated |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Sections of a navigation

A group of a navigation with a title, a position and its pages and posts. A section is written along with its navigation, or through the API with `navigation_uuid`.

- **Code:** `section`
- **In the backend:** Inside a navigation
- **Guide:** [content.md](content.md#navigations-and-sections)
- **API:** `/api/section` - create, read, update, delete
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `section/create`\*, `section/delete`\*, `section/update`\* - [in detail](hooks.md#sections-of-a-navigation)
- **Events:** `section.create`, `section.update`, `section.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `title` | text, up to 255 |  | translated |
| `subdivided` | boolean | `false` |  |
| `position` | integer |  | required |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Variables

A named value the theme reads by its code, such as a phone number or a notice. A variable can be translated, or stored encrypted for extensions - an encrypted one never reaches a template or an answer of the API.

- **Code:** `global`
- **In the backend:** Settings → Variables - component `setting`
- **Guide:** [content.md](content.md#variables)
- **API:** `/api/global` - create, read, update, delete
- **Themes and members:** Open for reading: themes and members see the items that are visible to them.
- **Hooks:** `global/create`\*, `global/delete`\*, `global/update`\* - [in detail](hooks.md#variables)
- **Events:** `global.create`, `global.update`, `global.delete`
- **Note:** `value` is translated only when `localize` is on and `encrypt` is off.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `code` | text, up to 50 |  | required, unique |
| `name` | text, up to 100 |  | required |
| `value` | text |  | translated, stored encrypted when `encrypt` is on |
| `localize` | boolean | `false` |  |
| `encrypt` | boolean | `false` |  |
| `description` | text |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Files

A file or a folder of the file store, with versions and policies. The media of items (covers, avatars, the images of a field) are kept apart from it, with the item they belong to.

- **Code:** `file`
- **In the backend:** Files - component `file`
- **Guide:** [content.md](content.md#files-and-media)
- **API:** `/api/file` - read
- **Themes and members:** Open for reading: themes and members see the items that are visible to them. Only published items leave the backend.
- **Linked to:** `version` ([Files](#files)), `tag` ([Tags](#tags)), `policy` ([Policies](#policies))
- **Hooks:** `file/file/create-directory`, `file/file/create-file`, `file/media/create-directory`, `file/media/create-file`, `file/media/delete-for-resource`, `file/media/get`, `file/media/get-for-resource`, `file/media/get-original`, `file/shared/delete`, `file/shared/get-recurring`, `file/shared/move`, `file/shared/replace`, `file/shared/update`, `file/table/create`, `file/table/read`, `file/theme/create` - [in detail](hooks.md#files)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `name` | text, up to 255 |  | required |
| `display_name` | text, up to 255 |  | translated |
| `description` | text, up to 255 |  | translated |
| `kind` | text, up to 50 |  | required |
| `type` | text, up to 50 |  | required |
| `path` | text, up to 255 |  | required |
| `extension` | text, up to 50 |  |  |
| `size` | integer |  |  |
| `config` | json |  |  |
| `published` | boolean | `true` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Templates

A view, layout or partial written in the backend: the mails to members and partials the content of pages can use. The website itself renders with the files of the theme.

- **Code:** `template`
- **In the backend:** Settings → Templates - component `setting`
- **Guide:** [content.md](content.md#templates)
- **API:** `/api/template` - create, read, update, delete; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Linked to:** `parent` ([Templates](#templates))
- **Hooks:** `template/create`\*, `template/delete`, `template/initialize`, `template/update`, `template/validate` - [in detail](hooks.md#templates)
- **Events:** `template.create`, `template.update`, `template.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `type` | text, up to 50 |  | required |
| `kind` | text, up to 50 |  | required |
| `code` | text, up to 255 |  | required, unique |
| `name` | text, up to 255 |  | required, unique |
| `content` | json |  | translated |
| `inline_css` | boolean | `false` |  |
| `default` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Fields

A property added to a resource of hubsome or to a custom resource: its type, whether it is required, unique or translated, and where its values come from.

- **Code:** `field`
- **In the backend:** Settings → Fields - component `setting`
- **Guide:** [content.md](content.md#custom-resources-and-fields)
- **API:** `/api/field` - create, read, update, delete
- **Themes and members:** Open for reading: themes and members see the items that are visible to them.
- **Hooks:** `field/create`\*, `field/delete`\*, `field/initialize`, `field/multi-media/create`, `field/multi-media/delete`, `field/multi-media/get`, `field/update`\* - [in detail](hooks.md#fields)
- **Events:** `field.create`, `field.update`, `field.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `code` | text, up to 250 |  | required |
| `resource` | text, up to 50 |  | required |
| `type` | text, up to 255 |  | required |
| `source_resource` | text, up to 50 |  |  |
| `source_option` | text |  |  |
| `name` | text, up to 255 |  | required |
| `description` | text |  |  |
| `prefix` | text, up to 255 |  |  |
| `suffix` | text, up to 255 |  |  |
| `position` | integer |  |  |
| `localize` | boolean | `false` |  |
| `api_exclude` | boolean | `false` |  |
| `on_delete` | text, up to 20 |  |  |
| `unique` | boolean | `false` |  |
| `required` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Custom resources

The definition of a custom resource: its code, its template, the group of the navigation it is shown in and the property that names an item. Its items are described under [Items of a custom resource](#items-of-a-custom-resource).

- **Code:** `resource`
- **In the backend:** Settings → Resources - component `setting`
- **Guide:** [content.md](content.md#custom-resources-and-fields)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `resource/create`\*, `resource/delete`\*, `resource/initialize`, `resource/update`\* - [in detail](hooks.md#custom-resources)
- **Events:** `resource.create`, `resource.update`, `resource.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `code` | text, up to 50 |  | required, unique |
| `name` | text, up to 100 |  | required, unique |
| `description` | text |  | translated |
| `template` | text, up to 50 |  | required |
| `identifier` | text, up to 255 |  |  |
| `backend_component_hidden` | boolean | `false` |  |
| `backend_component_type` | text, up to 50 |  |  |
| `revision` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Items of a custom resource

The fields every item of a blank custom resource starts with. A resource on the template `member` starts with the fields of [Members](#members) instead. The fields set up in the backend come on top.

- **Code:** `<code of the resource>`
- **In the backend:** The group of the navigation the resource is set to (Contents, Profiles, Catalog) or an entry of its own
- **Guide:** [content.md](content.md#custom-resources-and-fields)
- **API:** `/api/<code>` - create, read, update, delete, with the permissions set on the key
- **Themes and members:** Closed until member access rules open it; a resource on the template `member` signs its members in
- **Hooks:** `shared/create`, `shared/delete`, `shared/initialize`, `shared/patch`, `shared/update`, `shared/update-password`, `shared/verify-password` - [in detail](hooks.md#items-of-a-custom-resource)
- **Events:** `<code>.create`, `<code>.update`, `<code>.delete`, `<code>.media.create`, `<code>.media.delete`, `<code>.share.create`, `<code>.share.update`, `<code>.share.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `slug` | text, up to 50 |  |  |
| `page_uuid` | uuid |  |  |
| `sitemap_exclude` | boolean | `false` |  |
| `published` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Translations

A term with its translations: a text of the website collected from the theme, or a translated property of an item. Each enabled language is a column of its own.

- **Code:** `locale`
- **In the backend:** Settings → Translations - component `setting`
- **Guide:** [content.md](content.md#languages-and-translations)
- **API:** `/api/locale` - read, update
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `locale/initialize`, `locale/update` - [in detail](hooks.md#translations)
- **Events:** None in the catalog of the webhooks.
- **Note:** The API changes one translation at a time: `PATCH /api/locale/<uuid>` with `{ locale, value }`.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `resource` | text, up to 50 |  |  |
| `resource_uuid` | uuid |  |  |
| `resource_property` | text, up to 50 |  |  |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |
| `<language>` | text |  | one column per language of the instance, named by its code (`en`, `de` …) |

### Share links

A link that opens one item, or a folder of files, for whoever has it, until it expires. The theme renders it on its page `share`.

- **Code:** `share`
- **In the backend:** No page - created by extensions
- **Guide:** [members.md](members.md#share-links)
- **API:** Not served by the API.
- **Themes and members:** Closed until member access rules open it.
- **Hooks:** `share/create`, `share/delete`, `share/delete-by-resource`, `share/get-by-resource`, `share/resolve`, `share/update` - [in detail](hooks.md#share-links)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `name` | text, up to 50 |  | required |
| `resource` | text, up to 50 |  | required |
| `resource_uuid` | uuid |  | required |
| `message` | text |  |  |
| `token_uuid` | text, up to 255 |  | required, unique, never in an answer of the API |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `expires_at` | date and time |  |  |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Scheduled publications

When an item goes online or offline on its own. One per item, removed once both times are carried out.

- **Code:** `publication`
- **In the backend:** Inside a page, a post, an article or a custom item
- **Guide:** [content.md](content.md#publishing-at-a-set-time)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `publication/execute`, `publication/schedule` - [in detail](hooks.md#scheduled-publications)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `resource` | text, up to 50 |  | required |
| `resource_uuid` | uuid |  | required |
| `publish_at` | date and time |  |  |
| `unpublish_at` | date and time |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |

### Versions

What a page, a post, a template or an item of a custom resource that keeps versions was after each change, to compare it and to bring it back.

- **Code:** `revision`
- **In the backend:** The tab Versions of a page, a post, a template or an item of a custom resource - the component of the item's page: `page`, `post`, `setting_template` or the one of the custom resource
- **Guide:** [content.md](content.md#versions)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `revision/compare`, `revision/list`, `revision/restore` - [in detail](hooks.md#versions)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `resource` | text, up to 50 |  | required |
| `resource_uuid` | uuid |  | required |
| `data` | json |  | required |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |

## Commerce

[Articles](#articles) · [Carts](#carts) · [Orders](#orders) · [Payments](#payments) · [Payment methods](#payment-methods) · [Subscriptions](#subscriptions) · [Subscription plans](#subscription-plans) · [Vouchers](#vouchers) · [Voucher redemptions](#voucher-redemptions) · [Promotions](#promotions) · [Tax rates](#tax-rates) · [Units](#units) · [Countries](#countries) · [Currencies](#currencies) · [Invoices](#invoices) · [Reserved stock](#reserved-stock)

### Articles

A product with its net price, tax rate, unit, stock and variants. An article with a page of its own has an address on the website.

- **Code:** `article`
- **In the backend:** Catalog → Articles - component `article`
- **Guide:** [commerce.md](commerce.md#articles)
- **API:** `/api/article` - create, read, update, delete
- **Themes and members:** Open for reading: themes and members see the items that are visible to them. Only published items leave the backend.
- **Linked to:** `child` ([Articles](#articles)), `tag` ([Tags](#tags)), `promotion` ([Promotions](#promotions))
- **Hooks:** `article/create`\*, `article/delete`\*, `article/stock/check`, `article/stock/release`, `article/stock/reserve`, `article/update`\* - [in detail](hooks.md#articles)
- **Events:** `article.create`, `article.update`, `article.delete`, `article.media.create`, `article.media.delete`, `article.stock`, `article.sold_out`, `article.publication.schedule`
- **Note:** The API finds an article by its reference number as well: `GET /api/article/<reference_number>`, with its variants.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `reference_number` | text, up to 255 |  |  |
| `name` | text, up to 255 |  | required, translated |
| `slug` | text, up to 50 |  |  |
| `page_uuid` | uuid |  |  |
| `sitemap_exclude` | boolean | `false` |  |
| `version` | boolean | `false` |  |
| `published` | boolean | `false` |  |
| `description` | cards of the editor |  | translated, served with its html as `description_html`, its css and js as `description_css` and `description_js` |
| `price_cost` | decimal | `0` |  |
| `price_sales` | decimal | `0` |  |
| `stock` | decimal | `0` |  |
| `stock_managed` | boolean | `false` |  |
| `sold_out_manual` | boolean | `false` |  |
| `currency_uuid` | uuid |  |  |
| `unit_uuid` | uuid |  |  |
| `tax_rate_uuid` | uuid |  |  |
| `vendor_uuid` | uuid |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Carts

The articles a guest or a member has chosen, with their amounts. A payment turns a cart into an order.

- **Code:** `cart`
- **In the backend:** Catalog → Cart (read only) - component `cart`
- **Guide:** [commerce.md](commerce.md#carts)
- **API:** Not served by the API.
- **Themes and members:** Closed until member access rules open it.
- **Linked to:** `article` ([Articles](#articles))
- **Hooks:** `cart/add-article`, `cart/checkout`, `cart/clear`, `cart/create`, `cart/delete`, `cart/delete-article`, `cart/delete-by-owner`, `cart/get`, `cart/get-by-owner`, `cart/initialize`, `cart/remove-article`, `cart/set-amount`, `cart/set-article`, `cart/set-voucher` - [in detail](hooks.md#carts)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `identifier` | text, up to 50 |  | required |
| `resource_uuid` | uuid |  |  |
| `resource` | text, up to 50 |  | required |
| `voucher_uuid` | uuid |  |  |
| `created_at` | date and time | now | set by hubsome |
| `updated_at` | date and time |  | set by hubsome |

### Orders

A purchase with its line items as they were at the time, its addresses, its status, its totals and its invoices. Orders are created by payments, subscriptions, the checkout without a provider and the API.

- **Code:** `order`
- **In the backend:** Catalog → Order (read only, can be cancelled) - component `order`
- **Guide:** [commerce.md](commerce.md#orders)
- **API:** `/api/order` - read
- **Themes and members:** Closed until member access rules open it.
- **Hooks:** `order/cancel`, `order/create`\*, `order/create-from-cart`, `order/invoice/cancel`, `order/invoice/create`, `order/invoice/get-pdf`, `order/update`\*, `order/update-status` - [in detail](hooks.md#orders)
- **Events:** `order.create`, `order.update`, `order.cancel`, `order.oversold`, `order.invoice.create`, `order.invoice.cancel`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `reference_number` | text, up to 255 |  | required, unique |
| `resource_uuid` | uuid |  | required |
| `resource` | text, up to 50 |  | required |
| `shipment_street` | text, up to 255 |  |  |
| `shipment_street_number` | text, up to 50 |  |  |
| `shipment_city` | text, up to 255 |  |  |
| `shipment_postal_code` | text, up to 50 |  |  |
| `shipment_country_uuid` | uuid |  |  |
| `invoice_street` | text, up to 255 |  |  |
| `invoice_street_number` | text, up to 50 |  |  |
| `invoice_city` | text, up to 255 |  |  |
| `invoice_postal_code` | text, up to 50 |  |  |
| `invoice_country_uuid` | uuid |  |  |
| `drop_shipping` | boolean | `false` |  |
| `stock_oversold` | boolean | `false` |  |
| `stock_change` | json |  |  |
| `stock_released` | boolean | `false` |  |
| `status` | text, up to 50 |  | required |
| `source` | text, up to 50 |  | required |
| `email` | text, up to 255 |  |  |
| `invoice_name` | text, up to 255 |  |  |
| `shipment_name` | text, up to 255 |  |  |
| `locale` | text, up to 10 |  |  |
| `payment_method_uuid` | uuid |  |  |
| `voucher_code` | text, up to 255 |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Payments

A payment received through a payment method, linked to its order.

- **Code:** `payment`
- **In the backend:** Catalog → Order, with the order - component `order`
- **Guide:** [commerce.md](commerce.md#orders)
- **API:** `/api/payment` - read
- **Themes and members:** Closed until member access rules open it.
- **Hooks:** `payment/create`\*, `payment/delete`, `payment/update` - [in detail](hooks.md#payments)
- **Events:** `payment.create`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `payment_method_uuid` | uuid |  | required |
| `amount` | decimal |  | required |
| `config` | json |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Payment methods

A way to pay - invoice, prepayment, cash, PayPal or Stripe - with the credentials of its provider.

- **Code:** `payment_method`
- **In the backend:** Settings → Payment method - component `setting`
- **Guide:** [commerce.md](commerce.md#payment-methods)
- **API:** `/api/payment_method` - create, read, update, delete; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `payment_method/create`\*, `payment_method/delete`\*, `payment_method/paypal/cancel-subscription`, `payment_method/paypal/create-order`, `payment_method/paypal/create-plan`, `payment_method/paypal/get-access-token`, `payment_method/paypal/get-article-script-tag`, `payment_method/paypal/get-cart-script-tag`, `payment_method/paypal/get-order-confirmation`, `payment_method/paypal/get-script-tag`, `payment_method/paypal/get-subscription`, `payment_method/paypal/get-subscription-button-tag`, `payment_method/paypal/verify-webhook`, `payment_method/stripe/cancel-subscription`, `payment_method/stripe/create-checkout`, `payment_method/stripe/create-price`, `payment_method/stripe/create-subscription-checkout`, `payment_method/stripe/get-checkout`, `payment_method/stripe/get-subscription`, `payment_method/stripe/verify-webhook`, `payment_method/update`\* - [in detail](hooks.md#payment-methods)
- **Events:** `payment_method.create`, `payment_method.update`, `payment_method.delete`
- **Note:** The secrets of the providers in `config` (`client_secret` of PayPal, `secret_key` and `webhook_secret` of Stripe) are stored encrypted.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `type` | text, up to 255 |  | required |
| `code` | text, up to 255 |  | required, unique |
| `name` | text, up to 255 |  | required |
| `description` | cards of the editor |  | served with its html as `description_html`, its css and js as `description_css` and `description_js` |
| `business_uuid` | uuid |  |  |
| `config` | json |  | its secrets stored encrypted |
| `active` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Subscriptions

A recurring payment of a member through PayPal or Stripe, with its status and the date it is paid until. Every paid period becomes an order and a payment.

- **Code:** `subscription`
- **In the backend:** Catalog → Subscriptions - component `subscription`
- **Guide:** [commerce.md](commerce.md#subscriptions)
- **API:** `/api/subscription` - read
- **Themes and members:** Closed until member access rules open it.
- **Hooks:** `subscription/cancel`, `subscription/confirm`, `subscription/create`\*, `subscription/delete`\*, `subscription/ensure-plan`, `subscription/get`, `subscription/get-by-resource`, `subscription/start`, `subscription/sync`, `subscription/update`\* - [in detail](hooks.md#subscriptions)
- **Events:** `subscription.create`, `subscription.update`, `subscription.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `payment_method_uuid` | uuid |  | required |
| `article_uuid` | uuid |  | required |
| `resource` | text, up to 50 |  | required |
| `resource_uuid` | uuid |  | required |
| `external_id` | text, up to 255 |  |  |
| `status` | text, up to 20 |  | required |
| `paid_until` | date and time |  |  |
| `config` | json |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Subscription plans

The plan at the provider an article is subscribed with: its price, currency and interval. A new plan is created when one of them changes.

- **Code:** `subscription_plan`
- **In the backend:** No page - created when a subscription starts
- **Guide:** [commerce.md](commerce.md#subscriptions)
- **API:** Not served by the API.
- **Themes and members:** Closed until member access rules open it.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `payment_method_uuid` | uuid |  | required |
| `article_uuid` | uuid |  | required |
| `external_id` | text, up to 255 |  | required |
| `product_id` | text, up to 255 |  |  |
| `price` | decimal |  | required |
| `currency` | text, up to 3 |  | required |
| `interval_unit` | text, up to 10 |  | required |
| `interval_count` | integer |  | required |
| `account` | text, up to 255 |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |

### Vouchers

A code that takes a percentage, an amount or the whole price off, with its validity and its limits of use.

- **Code:** `voucher`
- **In the backend:** Catalog → Vouchers - component `voucher`
- **Guide:** [commerce.md](commerce.md#vouchers)
- **API:** `/api/voucher` - create, read, update, delete
- **Themes and members:** Closed until member access rules open it.
- **Linked to:** `article` ([Articles](#articles))
- **Hooks:** `voucher/calculate`, `voucher/create`\*, `voucher/delete`\*, `voucher/get`, `voucher/get-redemptions`, `voucher/list`, `voucher/redeem`, `voucher/update`\*, `voucher/validate` - [in detail](hooks.md#vouchers)
- **Events:** `voucher.create`, `voucher.update`, `voucher.delete`, `voucher.redeem`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `code` | text, up to 50 |  | required, unique |
| `type` | text, up to 50 |  | required |
| `value` | decimal |  | required |
| `description` | text |  |  |
| `active` | boolean | `false` |  |
| `usage_limit` | integer |  |  |
| `duration` | text, up to 20 | `forever` |  |
| `start_at` | date and time |  |  |
| `end_at` | date and time |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Voucher redemptions

A record that a voucher was used, by whom and for what. Written by the hook `voucher/redeem`.

- **Code:** `voucher_redemption`
- **In the backend:** Inside a voucher
- **Guide:** [commerce.md](commerce.md#vouchers)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `voucher_uuid` | uuid |  | required |
| `resource` | text, up to 50 |  | required |
| `resource_uuid` | uuid |  | required |
| `order_uuid` | uuid |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |

### Promotions

A campaign shown on the website, with its articles, tags and vouchers. A promotion changes no price.

- **Code:** `promotion`
- **In the backend:** Catalog → Promotions - component `promotion`
- **Guide:** [commerce.md](commerce.md#promotions)
- **API:** `/api/promotion` - create, read, update, delete
- **Themes and members:** Open for reading: themes and members see the items that are visible to them. Only published items leave the backend.
- **Linked to:** `article` ([Articles](#articles)), `tag` ([Tags](#tags)), `voucher` ([Vouchers](#vouchers))
- **Hooks:** `promotion/create`\*, `promotion/delete`\*, `promotion/update`\* - [in detail](hooks.md#promotions)
- **Events:** `promotion.create`, `promotion.update`, `promotion.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `title` | text, up to 255 |  | required |
| `description` | cards of the editor |  | served with its html as `description_html`, its css and js as `description_css` and `description_js` |
| `disclaimer` | cards of the editor |  | served with its html as `disclaimer_html`, its css and js as `disclaimer_css` and `disclaimer_js` |
| `start_at` | date and time |  |  |
| `end_at` | date and time |  |  |
| `published_at` | date and time |  |  |
| `published` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Tax rates

A rate of tax in percent that an article is sold with.

- **Code:** `tax_rate`
- **In the backend:** Settings → Tax rate - component `setting`
- **Guide:** [commerce.md](commerce.md#articles)
- **API:** `/api/tax_rate` - create, read, update, delete
- **Themes and members:** Open for reading: themes and members see the items that are visible to them.
- **Hooks:** `tax_rate/create`\*, `tax_rate/delete`\*, `tax_rate/update`\* - [in detail](hooks.md#tax-rates)
- **Events:** `tax_rate.create`, `tax_rate.update`, `tax_rate.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `name` | text, up to 50 |  | required, unique |
| `rate` | decimal |  | required |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Units

The unit an article is sold in, such as a piece, a kilogram or a litre, with its symbol.

- **Code:** `unit`
- **In the backend:** Settings → Units - component `setting`
- **Guide:** [commerce.md](commerce.md#articles)
- **API:** `/api/unit` - create, read, update, delete
- **Themes and members:** Open for reading: themes and members see the items that are visible to them.
- **Hooks:** `unit/create`\*, `unit/delete`\*, `unit/update`\* - [in detail](hooks.md#units)
- **Events:** `unit.create`, `unit.update`, `unit.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `type` | text, up to 100 |  | required, translated |
| `name` | text, up to 100 |  | required, translated |
| `symbol` | text, up to 50 |  | required, translated |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Countries

A country with its codes, its language and its currency. The enabled languages of the website are countries as well.

- **Code:** `country`
- **In the backend:** Settings → Countries - component `setting`
- **Guide:** [commerce.md](commerce.md#currencies-and-countries)
- **API:** `/api/country` - create, read, update, delete
- **Themes and members:** Open for reading: themes and members see the items that are visible to them.
- **Hooks:** `country/create`\*, `country/delete`\*, `country/update`\* - [in detail](hooks.md#countries)
- **Events:** `country.create`, `country.update`, `country.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `name` | text, up to 255 |  | required, unique, translated |
| `language` | text, up to 50 |  | required, translated |
| `continent` | text, up to 50 |  | required, translated |
| `locale` | text, up to 5 |  | required |
| `iso_code_a2` | text, up to 3 |  | required, unique |
| `iso_code_a3` | text, up to 3 |  | required, unique |
| `currency_uuid` | uuid |  |  |

### Currencies

A currency with its code and symbol. hubsome brings the euro and the US dollar.

- **Code:** `currency`
- **In the backend:** No page
- **Guide:** [commerce.md](commerce.md#currencies-and-countries)
- **API:** `/api/currency` - read
- **Themes and members:** Open for reading: themes and members see the items that are visible to them.
- **Hooks:** `currency/create`\*, `currency/delete`\*, `currency/update`\* - [in detail](hooks.md#currencies)
- **Events:** `currency.create`, `currency.update`, `currency.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `name` | text, up to 50 |  | required, unique |
| `iso_code` | text, up to 3 |  | required, unique |
| `symbol` | text, up to 5 |  | required |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it | `setup` | set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Invoices

The invoice of an order, or the cancellation of one, as it was when it was made: seller, buyer, lines, totals and the PDF. Never changed or deleted.

- **Code:** `invoice`
- **In the backend:** Inside an order
- **Guide:** [commerce.md](commerce.md#invoices)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `reference_number` | text, up to 255 |  | required, unique |
| `type` | text, up to 50 |  | required |
| `order_uuid` | uuid |  | required |
| `invoice_uuid` | uuid |  | unique |
| `data` | json |  | required |
| `date` | date |  |  |
| `due_date` | date |  |  |
| `paid` | boolean |  |  |
| `currency` | text, up to 3 |  |  |
| `total_net` | decimal |  |  |
| `total_gross` | decimal |  |  |
| `buyer_name` | text, up to 255 |  |  |
| `buyer_email` | text, up to 255 |  |  |
| `pdf` | bytea |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |

### Reserved stock

The stock a cart holds while its buyer pays at Stripe. Goes into the order when the payment arrives, or back to the articles.

- **Code:** `stock_reservation`
- **In the backend:** No page
- **Guide:** [commerce.md](commerce.md#stock)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `cart_uuid` | uuid |  | required |
| `payment_method_uuid` | uuid |  | required |
| `checkout_id` | text, up to 255 |  | unique |
| `order_uuid` | uuid |  |  |
| `stock_change` | json |  | required |
| `expires_at` | date and time |  |  |
| `created_at` | date and time | now | set by hubsome |

## Members and access

[Members](#members) · [Businesses](#businesses) · [Memberships](#memberships) · [Guests](#guests) · [Genders](#genders) · [Policies](#policies) · [Member access rules](#member-access-rules)

### Members

A person who signs in to the website or to an app: their name, email, business and the switch that lets them in.

- **Code:** `member`
- **In the backend:** Profiles → Members - component `member`
- **Guide:** [members.md](members.md#member-accounts)
- **API:** `/api/member` - create, read, update, delete
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `member/create`\*, `member/delete`\*, `member/export`, `member/update`\* - [in detail](hooks.md#members)
- **Events:** `member.create`, `member.update`, `member.delete`, `member.signin`, `member.signup`, `member.media.create`, `member.media.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `business_uuid` | uuid |  |  |
| `gender_uuid` | uuid |  |  |
| `first_name` | text, up to 50 |  | required |
| `last_name` | text, up to 50 |  | required |
| `email` | text, up to 255 |  | required, unique |
| `password` | text, up to 200 |  | never in an answer of the API |
| `active` | boolean | `false` |  |
| `slug` | text, up to 50 |  |  |
| `page_uuid` | uuid |  |  |
| `sitemap_exclude` | boolean | `false` |  |
| `data` | json |  |  |
| `mail_locale` | text, up to 10 |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Businesses

A company or organisation members belong to. An inactive business keeps its members out.

- **Code:** `business`
- **In the backend:** Profiles → Businesses - component `business`
- **Guide:** [members.md](members.md#businesses-and-memberships)
- **API:** `/api/business` - create, read, update, delete
- **Themes and members:** Closed until member access rules open it.
- **Linked to:** `tag` ([Tags](#tags))
- **Hooks:** `business/create`\*, `business/delete`\*, `business/update`\* - [in detail](hooks.md#businesses)
- **Events:** `business.create`, `business.update`, `business.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `reference_number` | text, up to 255 |  |  |
| `name` | text, up to 255 |  | required |
| `alias` | text, up to 50 |  |  |
| `slug` | text, up to 50 |  |  |
| `page_uuid` | uuid |  |  |
| `sitemap_exclude` | boolean | `false` |  |
| `street` | text, up to 255 |  |  |
| `street_number` | text, up to 36 |  |  |
| `postal_code` | text, up to 36 |  |  |
| `city` | text, up to 255 |  |  |
| `country_uuid` | uuid |  |  |
| `website` | text, up to 50 |  |  |
| `tax_number` | text, up to 255 |  |  |
| `vat_id` | text, up to 255 |  |  |
| `email` | text, up to 255 |  |  |
| `phone` | text, up to 255 |  |  |
| `bank_holder` | text, up to 255 |  |  |
| `bank_iban` | text, up to 50 |  |  |
| `bank_bic` | text, up to 50 |  |  |
| `active` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Memberships

A kind of membership with a name and its descriptions, for policies to grant access by.

- **Code:** `membership`
- **In the backend:** Settings → Memberships - component `member`
- **Guide:** [members.md](members.md#businesses-and-memberships)
- **API:** Not served by the API.
- **Themes and members:** Closed until member access rules open it.
- **Hooks:** `membership/create`\*, `membership/delete`\*, `membership/update`\* - [in detail](hooks.md#memberships)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `name` | text, up to 50 |  | required, unique |
| `description_external` | cards of the editor |  | served with its html as `description_external_html`, its css and js as `description_external_css` and `description_external_js` |
| `description_internal` | cards of the editor |  | served with its html as `description_internal_html`, its css and js as `description_internal_css` and `description_internal_js` |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Guests

A visitor who has not signed in, tied to their session. A guest has a cart and the data a theme keeps for them, and is gone once they sign in.

- **Code:** `guest`
- **In the backend:** No page
- **Guide:** [members.md](members.md#guests)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `gender_uuid` | uuid |  |  |
| `first_name` | text, up to 50 |  |  |
| `last_name` | text, up to 50 |  |  |
| `email` | text, up to 255 |  |  |
| `data` | json |  |  |
| `session_id` | text, up to 50 |  | required, unique |
| `created_at` | date and time | now | set by hubsome |
| `updated_at` | date and time |  | set by hubsome |

### Genders

The genders a member can choose, with the formal and the informal salutation.

- **Code:** `gender`
- **In the backend:** No page
- **Guide:** [members.md](members.md#member-accounts)
- **API:** `/api/gender` - read
- **Themes and members:** Open for reading: themes and members see the items that are visible to them.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `code` | text, up to 5 |  | required, unique |
| `name` | text, up to 50 |  | required, unique |
| `salutation_formal` | text, up to 50 |  | required |
| `salutation_informal` | text, up to 50 |  | required |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `created_at` | date and time | now | set by hubsome |

### Policies

A group of members, businesses and memberships that may open the pages, posts, files and collections the policy is linked to.

- **Code:** `policy`
- **In the backend:** Settings → Policies - component `setting`
- **Guide:** [members.md](members.md#policies)
- **API:** `/api/policy` - create, read, update, delete; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Linked to:** `business` ([Businesses](#businesses)), `member` ([Members](#members)), `membership` ([Memberships](#memberships))
- **Hooks:** `policy/create`\*, `policy/delete`\*, `policy/update`\*, `policy/verify` - [in detail](hooks.md#policies)
- **Events:** `policy.create`, `policy.update`, `policy.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `code` | text, up to 50 |  | required, unique |
| `name` | text, up to 255 |  | required |
| `active` | boolean | `false` |  |
| `inverse` | json |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  |  |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Member access rules

What members may read and write of a resource, as rules set by an administrator. Extensions declare their rules in their code instead.

- **Code:** `member_access`
- **In the backend:** Settings → Member access - component `setting`
- **Guide:** [member-access.md](member-access.md)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `resource` | text, up to 100 |  | required, unique |
| `rule` | json |  | required |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

## Administration

[Users](#users) · [Roles](#roles) · [Components](#components) · [API keys](#api-keys) · [Webhooks](#webhooks) · [Webhook deliveries](#webhook-deliveries) · [Mailboxes](#mailboxes) · [AI instances](#ai-instances) · [Scripts](#scripts) · [Cookies](#cookies) · [Settings](#settings) · [Themes](#themes) · [Backups](#backups) · [Extensions](#extensions)

### Users

A person who works in the backend, with their role. A user signs in by a link sent by mail, and may add a password, a second factor and passkeys.

- **Code:** `user`
- **In the backend:** Profiles → Users - component `user`
- **Guide:** [operations.md](operations.md#users)
- **API:** `/api/user` - create, read, update, delete; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `user/create`\*, `user/delete`\*, `user/update`\* - [in detail](hooks.md#users)
- **Events:** `user.create`, `user.update`, `user.delete`, `user.signin`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `business_uuid` | uuid |  |  |
| `role_uuid` | uuid |  | required |
| `gender_uuid` | uuid |  |  |
| `first_name` | text, up to 50 |  | required |
| `last_name` | text, up to 50 |  | required |
| `email` | text, up to 255 |  | required, unique |
| `password` | text, up to 255 |  | never in an answer of the API |
| `active` | boolean | `false` |  |
| `config` | json |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Roles

The components of the backend a user may open. Every user has one role.

- **Code:** `role`
- **In the backend:** Settings → Roles - component `setting`
- **Guide:** [roles.md](roles.md)
- **API:** `/api/role` - create, read, update, delete; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Linked to:** `component` ([Components](#components))
- **Hooks:** `role/create`\*, `role/delete`\*, `role/update`\* - [in detail](hooks.md#roles)
- **Events:** `role.create`, `role.update`, `role.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `code` | text, up to 50 |  | required, unique |
| `name` | text, up to 255 |  | required, unique |
| `description` | text, up to 255 |  |  |
| `default` | boolean | `false` |  |
| `administrator` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `published_at` | date and time |  |  |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Components

A part of the backend a role can hold, such as pages, orders or the administration.

- **Code:** `component`
- **In the backend:** No page - a fixed list, assigned in a role
- **Guide:** [roles.md](roles.md#components)
- **API:** `/api/component` - read; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `kind` | text, up to 50 |  | required |
| `type` | text, up to 50 |  |  |
| `code` | text, up to 50 |  | required, unique |
| `name` | text, up to 50 |  | required |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### API keys

A key for an app or an integration: the resources it reaches with their actions, filters and fields, its rate limit and its tokens. A token is shown once when it is created.

- **Code:** `api`
- **In the backend:** Settings → API - component `setting`
- **Guide:** [api.md](api.md#setting-up-a-key)
- **API:** `/api/api` - create, read, update, delete; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Linked to:** `article` ([Articles](#articles)), `business` ([Businesses](#businesses)), `file` ([Files](#files)), `member` ([Members](#members)), `membership` ([Memberships](#memberships)), `page` ([Pages](#pages)), `post` ([Posts](#posts)), `role` ([Roles](#roles)), `user` ([Users](#users))
- **Hooks:** `api/create`\*, `api/delete`\*, `api/update`\* - [in detail](hooks.md#api-keys)
- **Events:** `api.create`, `api.update`, `api.delete`, `api.token.create`, `api.token.delete`
- **Note:** The tokens of a key are managed under `/api/api/<uuid>/token`.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `resource` | text, up to 50 |  |  |
| `resource_uuid` | uuid |  |  |
| `name` | text, up to 255 |  | required |
| `description` | text, up to 255 |  |  |
| `rate_limit` | integer |  |  |
| `config` | json |  | required |
| `active` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Webhooks

An address hubsome calls when an event it subscribed to is recorded, signed with its secret.

- **Code:** `webhook`
- **In the backend:** Settings → Webhooks - component `setting`
- **Guide:** [integrations.md](integrations.md#webhooks)
- **API:** `/api/webhook` - create, read, update, delete; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `webhook/create`\*, `webhook/delete`\*, `webhook/secret-regenerate`, `webhook/test`, `webhook/update`\* - [in detail](hooks.md#webhooks)
- **Events:** `webhook.create`, `webhook.update`, `webhook.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `name` | text, up to 255 |  | required |
| `description` | text, up to 255 |  |  |
| `url` | text, up to 2048 |  | required |
| `method` | text, up to 10 | `post` |  |
| `secret` | text, up to 255 |  | required, stored encrypted, never in an answer of the API |
| `event` | json |  | required |
| `active` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Webhook deliveries

The log of the calls of a webhook with their answers, kept as long as the events.

- **Code:** `webhook_delivery`
- **In the backend:** Inside a webhook → Deliveries
- **Guide:** [integrations.md](integrations.md#webhooks)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `webhook_uuid` | uuid |  | required |
| `event_uuid` | uuid |  |  |
| `event` | text, up to 255 |  | required |
| `success` | boolean | `false` |  |
| `status` | integer |  |  |
| `error` | text, up to 500 |  |  |
| `attempt` | integer | `1` |  |
| `duration` | integer |  |  |
| `created_at` | date and time | now | set by hubsome |

### Mailboxes

An SMTP account hubsome sends mail through. The default mailbox sends every mail of hubsome.

- **Code:** `mailbox`
- **In the backend:** Settings → Mailboxes - component `setting`
- **Guide:** [operations.md](operations.md#mailboxes-and-email)
- **API:** `/api/mailbox` - create, read, update, delete; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `mailbox/create`\*, `mailbox/delete`\*, `mailbox/update`\* - [in detail](hooks.md#mailboxes)
- **Events:** `mailbox.create`, `mailbox.update`, `mailbox.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `title` | text, up to 50 |  | required |
| `description` | text, up to 100 |  |  |
| `name` | text, up to 50 |  | required |
| `email` | text, up to 50 |  | required |
| `server` | text, up to 50 |  | required |
| `user` | text, up to 50 |  | required |
| `password` | text, up to 200 |  | required, stored encrypted, never in an answer of the API |
| `secure` | boolean | `true` |  |
| `port` | integer | `465` |  |
| `default` | boolean | `false` |  |
| `active` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### AI instances

A connection to a language model: its provider, model, purposes, budgets and data policy.

- **Code:** `ai_instance`
- **In the backend:** Settings → AI instances - component `setting`
- **Guide:** [ai.md](ai.md#instances)
- **API:** `/api/ai_instance` - create, read, update, delete; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `ai_instance/create`\*, `ai_instance/delete`\*, `ai_instance/models`, `ai_instance/test`, `ai_instance/update`\* - [in detail](hooks.md#ai-instances)
- **Events:** `ai_instance.create`, `ai_instance.update`, `ai_instance.delete`, `ai_instance.request`
- **Note:** The further headers in `config` are stored encrypted, like the API key.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `type` | text, up to 50 |  | required |
| `code` | text, up to 255 |  | required, unique |
| `name` | text, up to 255 |  | required |
| `description` | text |  |  |
| `base_url` | text, up to 2048 |  |  |
| `api_key` | text |  | stored encrypted, never in an answer of the API |
| `model` | text, up to 255 |  |  |
| `model_embedding` | text, up to 255 |  |  |
| `system_prompt` | text |  |  |
| `temperature` | integer |  |  |
| `max_output_tokens` | integer |  |  |
| `context_window` | integer |  |  |
| `timeout` | integer | `60` |  |
| `capability` | json |  |  |
| `purpose` | json |  |  |
| `data_policy` | text, up to 20 | `local` |  |
| `log_content` | boolean | `true` |  |
| `budget_monthly` | integer |  |  |
| `budget_user_monthly` | integer |  |  |
| `budget_user` | json |  |  |
| `user_allowed` | json |  |  |
| `system_allowed` | boolean | `false` |  |
| `rate_limit` | integer |  |  |
| `personal_data_allowed` | boolean | `false` |  |
| `config` | json |  | its secrets stored encrypted |
| `default` | boolean | `false` |  |
| `active` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Scripts

A script the website loads, such as analytics or a chat: an address, inline code or markup, linked to the cookies it needs consent for and the pages it runs on.

- **Code:** `script`
- **In the backend:** Settings → Scripts - component `setting`
- **Guide:** [integrations.md](integrations.md#scripts-and-cookies)
- **API:** `/api/script` - create, read, update, delete; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Linked to:** `cookie` ([Cookies](#cookies)), `page` ([Pages](#pages))
- **Hooks:** `script/create`\*, `script/delete`\*, `script/update`\* - [in detail](hooks.md#scripts)
- **Events:** `script.create`, `script.update`, `script.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `name` | text, up to 255 |  | required, unique |
| `code` | text, up to 255 |  | required, unique |
| `description` | text |  |  |
| `type` | text, up to 16 |  |  |
| `source` | text |  |  |
| `defer` | boolean | `false` |  |
| `async` | boolean | `false` |  |
| `js` | text |  |  |
| `html` | text |  |  |
| `position` | text, up to 16 | `body` |  |
| `active` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Cookies

A cookie the website asks consent for, with its type and its description for the cookie banner (of hubsome or of the theme).

- **Code:** `cookie`
- **In the backend:** Settings → Cookies - component `setting`
- **Guide:** [integrations.md](integrations.md#scripts-and-cookies)
- **API:** `/api/cookie` - create, read, update, delete
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `cookie/consent`, `cookie/create`\*, `cookie/delete`\*, `cookie/update`\* - [in detail](hooks.md#cookies)
- **Events:** `cookie.create`, `cookie.update`, `cookie.delete`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `code` | text, up to 255 |  | required, unique |
| `name` | text, up to 50 |  | required |
| `type` | text, up to 50 |  | required |
| `description` | cards of the editor |  | served with its html as `description_html`, its css and js as `description_css` and `description_js` |
| `business_uuid` | uuid |  |  |
| `necessary` | boolean | `false` |  |
| `active` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Settings

The settings of the instance and of its theme, one row per area. The API reads them and changes the sections `access`, `link`, `seo`, `social` and `image`.

- **Code:** `setting`
- **In the backend:** Settings → System, Settings → Theme - component `setting`
- **Guide:** [operations.md](operations.md#settings)
- **API:** `/api/setting` - read, update; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `setting/core/update-access`\*, `setting/core/update-article`\*, `setting/core/update-backup`\*, `setting/core/update-brand`\*, `setting/core/update-csp`\*, `setting/core/update-image`\*, `setting/core/update-invoice`\*, `setting/core/update-language`\*, `setting/core/update-link`\*, `setting/core/update-linkage`\*, `setting/core/update-maintenance`\*, `setting/core/update-order`\*, `setting/core/update-router`\*, `setting/core/update-seo`\*, `setting/core/update-social`\*, `setting/theme/update-config`\*, `setting/theme/update-consent`\*, `setting/theme/update-editor`\*, `setting/theme/update-view-mapping`\* - [in detail](hooks.md#settings)
- **Events:** `setting.update`
- **Note:** The passwords of the private mode and the tokens of the linkage are stored encrypted. The linkage is never in an answer of the API.

| Field | Type | Default | Notes |
|---|---|---|---|
| `kind` | text, up to 50 |  | required |
| `type` | text, up to 50 |  | required |
| `data` | json |  |  |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Themes

An installed theme with its configuration. One theme is active and renders the website.

- **Code:** `theme`
- **In the backend:** Settings → Theme - component `setting`
- **Guide:** [themes.md](themes.md)
- **API:** `/api/theme` - read, update; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `theme/set-active`\* - [in detail](hooks.md#themes)
- **Events:** `theme.update`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `file_uuid` | uuid |  | required, unique |
| `name` | text, up to 50 |  | required |
| `version` | text, up to 50 |  | required |
| `description` | text, up to 255 |  |  |
| `author` | text, up to 50 |  | required |
| `license` | text, up to 50 |  | required |
| `config` | json |  |  |
| `active` | boolean | `false` |  |
| `default` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Backups

A copy of the data of the instance as a file, restored in the backend. Media, files, themes and keys are not part of it.

- **Code:** `backup`
- **In the backend:** Settings → Data backup - component `setting`
- **Guide:** [operations.md](operations.md#backups)
- **API:** `/api/backup` - list, read, create, delete; the key needs Administration
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `backup/create`\*, `backup/delete`\*, `backup/restore`, `backup/run`, `backup/target/test` - [in detail](hooks.md#backups)
- **Events:** `backup.create`, `backup.delete`, `backup.restore`

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `file_uuid` | uuid |  | required |
| `name` | text, up to 50 |  | required |
| `resource` | text |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Extensions

An extension of the active theme, registered on every boot. `GET /api/status/instance` lists them.

- **Code:** `extension`
- **In the backend:** No page - they come with the theme
- **Guide:** [extensions.md](extensions.md)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `code` | text, up to 50 |  | required, unique |
| `name` | text, up to 255 |  | required |
| `version` | text, up to 50 |  | required |
| `author` | text, up to 50 |  |  |
| `data` | json |  |  |
| `config` | json |  |  |
| `active` | boolean | `false` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time |  | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

## Kept by hubsome

[AI conversations](#ai-conversations) · [Events](#events) · [Sessions](#sessions) · [Tokens](#tokens) · [Passkeys](#passkeys) · [Second factors](#second-factors) · [Links between items](#links-between-items) · [Content of extensions](#content-of-extensions) · [Migrations](#migrations) · [Schedule jobs](#schedule-jobs) · [Background jobs](#background-jobs) · [Tasks of the background jobs](#tasks-of-the-background-jobs)

### AI conversations

What a user and the assistant of the backend said, so it can be read and go on later. Kept for `EVENT_RETENTION_DAYS` after it last went on, and only shown to its user.

- **Code:** `ai_chat`
- **In the backend:** AI → Assistant, each user their own - component `ai`
- **Guide:** [ai.md](ai.md#the-assistant)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `title` | text, up to 100 |  | required |
| `state` | json |  | required |
| `version` | integer | `1` |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | required, set by hubsome |
| `updated_at` | date and time | now | set by hubsome |
| `updated_by` | uuid of who did it |  | set by hubsome |

### Events

What happened to an item, when and by whom. Events feed the history, the webhooks and the budgets of the AI, and are kept for `EVENT_RETENTION_DAYS`.

- **Code:** `event`
- **In the backend:** Dashboard → History - component `dashboard`
- **Guide:** [operations.md](operations.md#events-and-history)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `event/create`, `event/delete`, `event/delete-by-resource`, `event/get-by-resource`, `event/update` - [in detail](hooks.md#events)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `resource` | text, up to 50 |  | required |
| `resource_uuid` | uuid |  | required |
| `event` | text, up to 50 |  | required |
| `source` | text, up to 50 | `core` |  |
| `data` | json |  |  |
| `created_at` | date and time | now | set by hubsome |
| `created_by` | uuid of who did it |  | set by hubsome |

### Sessions

A signed-in browser. Sessions are never served and never part of a backup.

- **Code:** `session`
- **In the backend:** Profile → Sessions (users) - every user
- **Guide:** [members.md](members.md#sessions-and-devices)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `session/signin/code`, `session/signin/execute`, `session/signin/request`, `session/signin/two-factor`, `session/signin/validate`, `session/signup/code`, `session/signup/execute`, `session/signup/request` - [in detail](hooks.md#sessions)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `sid` | text, up to 255 |  | required, unique |
| `sess` | json |  | required |
| `created_at` | date and time | now | set by hubsome |
| `expire` | date and time |  | required |
| `updated_at` | date and time |  | set by hubsome |

### Tokens

The tokens of API keys, of the devices of members, of preview links and of the links that sign in, sign up and reset a password. Stored as hashes, shown once.

- **Code:** `token`
- **In the backend:** No page of their own
- **Guide:** [secrets.md](secrets.md)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `token/access/create`, `token/access/get-by-resource`, `token/access/verify`, `token/create`, `token/delete`, `token/generic/create`, `token/generic/get-by-resource`, `token/generic/verify` - [in detail](hooks.md#tokens)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `resource` | text, up to 50 |  | required |
| `resource_uuid` | uuid |  | required |
| `type` | text, up to 50 |  | required |
| `token` | text, up to 255 |  | required, unique, never in an answer of the API |
| `hint` | text, up to 20 |  |  |
| `name` | text, up to 100 |  |  |
| `scope` | text, up to 50 |  |  |
| `config` | json |  |  |
| `created_at` | date and time | now | set by hubsome |
| `expires_at` | date and time |  |  |
| `last_used_at` | date and time |  |  |

### Passkeys

A passkey a user or a member signs in with.

- **Code:** `passkey`
- **In the backend:** Profile → Security (users) - every user
- **Guide:** [members.md](members.md#sign-in)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `passkey/delete`, `passkey/get-by-resource`, `passkey/link`, `passkey/registration/options`, `passkey/registration/verify` - [in detail](hooks.md#passkeys)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `resource` | text, up to 50 |  | required |
| `resource_uuid` | uuid |  | required |
| `credential_id` | text |  | required, never in an answer of the API |
| `public_key` | text |  | required |
| `counter` | integer | `0` |  |
| `device_type` | text, up to 20 |  | required |
| `backed_up` | boolean | `false` |  |
| `transports` | json |  |  |
| `name` | text, up to 100 |  |  |
| `created_at` | date and time | now | set by hubsome |
| `last_used_at` | date and time |  |  |

### Second factors

The authenticator app of an account: its secret, stored encrypted, and the hashes of its recovery codes.

- **Code:** `two_factor`
- **In the backend:** Profile → Security (users), reset in the edit page of an account - every user
- **Guide:** [operations.md](operations.md#two-factor-authentication)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `two_factor/recovery-regenerate`, `two_factor/remove`, `two_factor/setup-confirm`, `two_factor/setup-start`, `two_factor/status`, `two_factor/verify` - [in detail](hooks.md#second-factors)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `resource` | text, up to 50 |  | required |
| `resource_uuid` | uuid |  | required |
| `secret` | text |  | required, stored encrypted, never in an answer of the API |
| `recovery_code` | json |  |  |
| `active` | boolean | `false` |  |
| `last_step` | integer |  |  |
| `created_at` | date and time | now | set by hubsome |
| `confirmed_at` | date and time |  |  |
| `last_used_at` | date and time |  |  |

### Links between items

The links of an item to others, such as the tags of a page or the pages of a section. They are read and written with the item they belong to, as one of its fields.

- **Code:** `resource_has_resource`
- **In the backend:** No page
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `code` | text, up to 50 |  | required |
| `source_resource_uuid` | uuid |  | required |
| `source_resource` | text, up to 50 |  | required |
| `target_resource_uuid` | uuid |  | required |
| `target_resource` | text, up to 50 |  | required |
| `config` | json |  |  |

### Content of extensions

What an extension delivered to a page or a navigation it keeps with `page/initialize` or `navigation/initialize` in the mode `merge` - per property the delivered value, the value the item held right after the extension wrote it, and the version seen in the backend. The page or the navigation shows which of its properties were changed in the backend.

- **Code:** `resource_initialize`
- **In the backend:** No page
- **Guide:** [extensions.md](extensions.md#content-the-backend-may-change)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `resource` | text, up to 50 |  | required |
| `resource_uuid` | uuid |  | required |
| `source` | text, up to 255 |  | required |
| `delivered` | json |  |  |
| `base` | json |  |  |
| `seen` | json |  |  |
| `created_at` | date and time | now | set by hubsome |
| `updated_at` | date and time |  | set by hubsome |

### Migrations

The migrations of hubsome that ran on this database, so each automatic one runs once.

- **Code:** `migration`
- **In the backend:** No page
- **Guide:** [operations.md](operations.md#migrations)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `id` | text, up to 100 |  | required, unique |
| `applied_at` | date and time | now | set by hubsome |
| `version` | text, up to 50 |  |  |

### Schedule jobs

The last time each schedule job of an extension was started for, so only one of several instances runs it.

- **Code:** `schedule_job`
- **In the backend:** Settings → System information → Schedule jobs - component `setting`
- **Guide:** [extensions.md](extensions.md#schedule-jobs)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `schedule_job/list`, `schedule_job/run` - [in detail](hooks.md#schedule-jobs)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `code` | text, up to 191 |  | required, unique |
| `slot` | date and time |  | required |

### Background jobs

The background jobs with their status and progress, kept for 7 days after they ended.

- **Code:** `background_job`
- **In the backend:** Settings → System information → Background jobs - component `setting`
- **Guide:** [operations.md](operations.md#background-jobs)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** `background_job/cancel`, `background_job/get`, `background_job/list`, `background_job/resume`, `background_job/retry`, `background_job/start` - [in detail](hooks.md#background-jobs)
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `uuid` | uuid |  | set by hubsome |
| `extension` | text, up to 255 |  |  |
| `code` | text, up to 100 |  | required |
| `lane` | text, up to 255 |  | required |
| `label` | text, up to 255 |  | required |
| `detail` | text, up to 255 |  |  |
| `status` | text, up to 20 |  | required |
| `input` | json |  |  |
| `total` | integer |  | required |
| `done` | integer | `0` |  |
| `failed` | integer | `0` |  |
| `error` | text |  |  |
| `created_by` | text, up to 255 |  | set by hubsome |
| `created_at` | date and time | now | set by hubsome |
| `started_at` | date and time |  |  |
| `finished_at` | date and time |  |  |
| `instance` | text, up to 36 |  |  |
| `lease_until` | date and time |  |  |

### Tasks of the background jobs

The tasks of each background job with what they gave or their error, so a background job goes on after a restart.

- **Code:** `background_task`
- **In the backend:** Settings → System information → Background jobs - component `setting`
- **Guide:** [operations.md](operations.md#background-jobs)
- **API:** Not served by the API.
- **Themes and members:** Never reaches a template, a member or member access rules.
- **Hooks:** none of its own
- **Events:** None in the catalog of the webhooks.

| Field | Type | Default | Notes |
|---|---|---|---|
| `background_job_uuid` | uuid |  | required |
| `position` | integer |  | required |
| `status` | text, up to 20 |  | required |
| `data` | json |  |  |
| `result` | json |  |  |
| `error` | text |  |  |
| `attempt` | integer | `0` |  |

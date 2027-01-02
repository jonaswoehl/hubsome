# Content

This document is for the people who write and organize the content of a hubsome website in its backend, and for
the administrators who configure it. It covers the content model: pages, posts, collections and addresses, tags,
navigations, variables, files and media, the editor, templates, custom resources, languages, search, the files for
search engines and AI agents, private mode, the history and the backend app. A theme developer finds here what the
theme gets from all of it; the contract of a theme is in [themes.md](themes.md) and the one of an extension in
[extensions.md](extensions.md). Every field of these resources is listed in [resources.md](resources.md#content).

## Contents

- [The backend at a glance](#the-backend-at-a-glance)
- [IDs](#ids)
- [Pages](#pages)
- [Publishing at a set time](#publishing-at-a-set-time)
- [Versions](#versions)
- [Posts](#posts)
- [Collections and addresses](#collections-and-addresses)
- [Tags](#tags)
- [Navigations and sections](#navigations-and-sections)
- [Variables](#variables)
- [Files and media](#files-and-media)
- [The editor](#the-editor)
- [Templates](#templates)
- [Custom resources and fields](#custom-resources-and-fields)
- [Languages and translations](#languages-and-translations)
- [Search](#search)
- [SEO and AI files](#seo-and-ai-files)
- [Private mode and maintenance](#private-mode-and-maintenance)
- [History and events](#history-and-events)
- [The backend app](#the-backend-app)

## The backend at a glance

The backend is reached under its namespace (`/<namespace>/`, set during the setup). Its navigation has these groups.
A backend user sees a group when their role grants it (see [roles.md](roles.md)).

| Group | What is in it |
|---|---|
| Dashboard | Figures, the latest publications and the history of events |
| Contents | Pages, Posts and the custom resources of the group "Contents" |
| Profiles | Members and the custom resources of the group "Profiles" (see [members.md](members.md)) |
| Catalog | Articles, orders and the custom resources of the group "Catalog" (see [commerce.md](commerce.md)) |
| Files | The file browser |
| AI assistant | The assistant and the tools of the AI (see [ai.md](ai.md)) |
| Settings | Everything below |

Settings is an overview of cards:

| Group of the settings | Entries |
|---|---|
| Contents | Navigation, Collection, Countries, Translations, Cookies, Scripts, API, Webhooks |
| Payments | Payment method, Units, Tax rate |
| Customization | Resources, Fields, Variables, Templates |
| Categorization | Tags, Membership, Role, Policy, Member access |
| Settings | Theme, Mailboxes, AI instances, Data backup, System, System information |

"Settings → System" holds the cards General, Language, SEO & AI, Access & connections and Media & cache - each card
is saved on its own. This document names the places as "Settings → System → Language" and so on.

## IDs

Roles, templates, custom resources, fields, variables, scripts, cookies, policies, navigations, payment methods and AI
instances have an ID (`code`), which themes, extensions and the API look them up by. The backend checks an ID while it
is typed, and the hooks refuse one that breaks the rules - both by the same rules:

| Of | Allowed |
|---|---|
| Templates, variables, fields | Lowercase letters, digits and `_`, starting with a letter - templates use the ID as a name, where a `-` would break it |
| Custom resources | Lowercase letters, digits, `_` and `-`, starting with a letter, up to 50 characters - the ID names the table and the path of the API |
| All others | Lowercase letters, digits, `_` and `-`, starting with a letter or a digit |

- **Spaces** are allowed nowhere, and an ID has at most 255 characters.
- **Unique** per resource - a field per resource it belongs to. A field can not take an ID every item has, such as
  `uuid`, `code`, `config`, `data`, `created_at`, `updated_at` or `field`, and one of type `media`, `multi_media` or
  `file` not `favicon`, `banner` or `custom` (see [Media](#media)).
- **An existing ID stays valid:** an item saved with its ID unchanged is not checked again, so an item from before
  these rules keeps an ID that breaks them until it is changed.
- **A hook** throws `invalid <resource> id <code>: <what is wrong>`, e.g. `invalid role id Editor: Only lowercase
  letters, digits, _ and - are allowed, starting with a letter or a digit.`
- **A backup** restores the fields of a custom resource with their IDs as they were saved.

Vouchers are not affected: their codes are typed by customers (e.g. `SUMMER-2026`).

## Pages

A page is the unit of the website: it has an address, a view of the theme renders it. Its fields:

| Field | Notes |
|---|---|
| Title | Translatable |
| Slug | The last segment of the address, unique across pages, posts and items with an address (see [Collections and addresses](#collections-and-addresses)) |
| Description | Cards of the editor that make html (no code or template cards), translatable |
| Content | Cards of the editor, translatable - see [The editor](#the-editor) |
| Meta title, meta description | For search engines, translatable; "Suggest with AI" fills them from the content when an AI instance is set up |
| Cover image | The media of type `cover` of the page |
| Internal tags, tags | See [Tags](#tags) |
| Collections | The directories of the address |
| Access | The policies that must pass to open the page (see [member-access.md](member-access.md)) |
| Custom fields | The fields added to the resource "page" under Settings → Fields |
| Translations | A tab with the translatable fields in every other language |
| Preview tokens | A tile, see below |

The flags of a page:

| Flag | Effect |
|---|---|
| Published | Only a published page is served; an unpublished one answers 404 (the status page). The sitemap, `llms.txt` and the search of the website leave it out |
| Restricted | Only signed-in members open it - see below |
| Exclude from search | The search of the website (the hook `search/frontend`) skips it |
| Exclude from sitemap | `sitemap.xml` and `llms.txt` leave it out |
| Respect request parameters | The segments after the slug are passed to the page instead of answering 404 - see [Param pages](#collections-and-addresses) |

- **The default pages:** `index` (the start page, the address of the language itself), `signin`, `share` and
  `status` are created by the setup and can not be deleted. `share` and `status` are excluded from the search and the
  sitemap. The status page renders every error (404, 403, 503 …) with the status in its context - with the view
  `status` of the theme if it has one, else like any page. The `signin` page is always rendered, even when it is marked restricted - otherwise a
  visitor sent to it would be sent to it again.
- **Restricted pages:** a visitor who is not signed in is redirected to `<language prefix>/signin?redirect=<address>`
  and sent back to the page once the session is signed in, whichever page the theme shows after the signin (the return
  is kept for a limited time). A signed-in member opens the page if the policies of the page and its collections pass;
  otherwise the status page answers 403. A policy on a page that is not restricted refuses a visitor without a signin
  right away.
- **Preview tokens:** the tile "Preview tokens" on the page (and on a post) makes tokens with a name and an optional
  expiry date. The link `<root url><address>?@hubsome-preview=<token>` opens the page although it is unpublished,
  restricted or behind the private mode - with the content as an administrator sees it. An expired token no longer
  opens anything and is deleted by a schedule shortly after. Delete a token to withdraw the link.
- **Preview of the content:** the eye in the header of a page (and of a post) shows the website beside the editor
  (with too little room below it), or instead of it, with the cards as they are in the editor - each change is shown after a short pause, nothing is
  saved. The width of a desktop, a tablet or a smartphone shows its layout, scaled down to the room there is. The draft
  is kept on the server for the session of the user (in memory, for an hour without a change) and shown on the address
  of the item with `?@hubsome-content-preview=1` - also in a new tab of the same browser, also for an unpublished item,
  to nobody else. The preview is in the default language of the website, whatever language the browser or the session
  prefers, as the draft is written in it - the website itself stays in the language it is read in. Another language
  chosen in the preview shows the saved translations, without the link to the editor. The config of the
  user keeps the view (open or closed, beside the editor or alone, the width) for the next item
  (`layout.editor.preview`). The cards of the preview are linked with the editor: the card under the pointer is
  outlined with its title, a click on it (not on one of its links or controls) or on its title shows it in the editor -
  opened, scrolled to and marked for a moment; the card worked on in the editor is outlined in the preview, which
  scrolls to it. For this the preview marks each card with comments (`<!-- hubsome:card <id> -->` …
  `<!-- /hubsome:card <id> -->`), the website itself does not. The fields are linked as well: a text of a field, an
  element with one in an attribute (e.g. an image with its alternative text) and an entry of a list (the element around
  its texts, e.g. one of the notifications of a hero) are outlined with the name of the field - a click shows the field
  in the editor. A text shown as it is in its field (one line, not formatted by the card) is edited right in the
  preview: a click on it, enter or leaving it takes it, escape keeps the text it had; the field gets each change, the
  preview is loaded again once the text is left. A text in markdown (a card of text, or a field of another card) is
  edited block by block: a paragraph, a heading or an entry of a list, with its bold texts, links and the like.
  Only the source of that block is replaced, the rest stays as it was written. Markdown that is typed (`**bold**`,
  `*italic*`, `` `code` ``, `[text](/address)`) becomes its formatting with the first letter (a link once it is
  complete). The closing characters, the right arrow or the shortcut of bold and italic (Ctrl or Cmd + B, I) at its end
  leave it again, the shortcut within it takes it away. `## ` or `- ` at the start of a paragraph makes it a heading or
  a list once it is left; any other character that would be formatting is escaped. In a list, enter goes on in a new
  entry with what is after the caret (the numbers after it are moved), and an empty entry is taken out once it is left -
  by enter, which ends the list, or by backspace, which goes back to the entry before. A block with an image, html or a
  handlebars expression, a table and code are edited in the editor, which a click on them shows. The editor marks the
  lines of the block picked or edited in the preview and scrolls to them. On a small screen, where the page scrolls the
  editor and the preview as one, a click in the preview does not leave it: a text is edited there, a card or field is
  outlined, and only a click on its title shows it in the editor. For this the iframe of the backend gets each text
  within invisible marks with its card and field and takes them out of the page - a field marked `inline: false` has none
  (see [extensions.md](extensions.md)).
- **A page that renders items:** a page chosen as the "Render Template" of items (articles, businesses, members,
  items of custom resources) shows a choice "Shown with" above its preview, listing those of its items with an
  address. With one chosen, the preview shows the page of that item - the draft of the page rendered with the item as
  its context, as visitors will see it once it is saved; "The page on its own" shows the page without an item.
- **Duplicating:** "Duplicate" in the list of pages copies a page as `<slug>-copy` (then `-copy-2`, …; the slug
  shortened to keep it within 50 characters) with the title "… (Copy)", its content, settings, tags, policies,
  collections and field values (unique fields excepted). The copy is unpublished.
- **Which view and layout render a page:** a view of the theme named like the slug; else the view mapped to one of
  the page's internal tags (Settings → Theme → View mapping); else the view `page` (or `post`); else `default`. The
  layout is the one mapped to an internal tag (Layout mapping), else `default`. See
  [themes.md](themes.md#which-view-renders-a-page).
- **Edit pages show** "Created" and "Last edited" with the date and the user, and the tab "Versions" what the page was
  before, see [Versions](#versions). The tab "Content" holds the editor and its preview, the tab "Visibility" the cover
  image, the web address, the flags, the schedule, the preview links and the access. The header shows the status as
  saved - "Published", "Draft" or "Scheduled for <date>", and "Restricted" - with the address of the page; a click on
  the status opens the tab "Visibility".

## Publishing at a set time

The tile "Schedule" on the edit page of a page, a post, an article or an item of a custom resource sets when it goes online
and when offline - both optional, in the time zone of the browser. The schedule runs every minute.

- The change is an update like any other: history, webhooks and caches follow, by "core".
- A time that passed while the instance was down is made up for; if both passed, the later one decides.
- A set time does not hide the item until then. Switch "Published" off as well if it is not to be seen before.
- Extensions use the hook `publication/schedule`.

## Versions

Every saved change of a page, a post or a template is kept as a version (tab "Versions"), and of the items of a custom
resource with "Keep versions" switched on (Settings → Resources, tile "Versions", template "Blank" only) - the latest 50 of each,
`REVISION_LIMIT` changes that and `0` keeps none. The first change also keeps the state before it.

- **Current** marks the latest version while the item is still as it holds. After a change made while no versions were
  kept, the latest one can be compared and restored like the others.
- **Compare** shows what restoring the version changes, field by field and line by line.
- **Restore** brings it back as a new change, so nothing is lost. The item keeps its address and stays online or offline as
  it is. Its images and translations are no part of a version.
- Switching an item on or off alone makes no version. The versions are deleted with the item. They stay
  when the resource gets another ID.
- **Custom resources** keep none by default, as many hold data an extension or the API changes often. Resources on the
  template `member` never do: old versions would keep personal data. Switched off again, the versions kept so far stay.

## Posts

A post has everything a page has (fields, flags, preview tokens, translations) and in addition:

| Field | Notes |
|---|---|
| Excerpt | Cards of the editor that make html, translatable - the theme shows it in lists |
| Authors | Members shown as authors; the theme gets them with the post |
| Featured | A flag the theme can use, e.g. to show featured posts at the top of a list |
| Publication date | A date the theme shows - it is for display only. A post is live as soon as it is published; a date in the future schedules nothing |

Every post lives in the default collection `post`, which the setup creates: its address is
`<language prefix>/post/<collections of the post…>/<slug>`. The default collection is always published and can not be
removed from the address.

## Collections and addresses

A collection (Settings → Collection) is a directory in the address of the pages or posts in it. It has a slug, a type
(pages or posts), the flag Published and policies of its own ("Access"): a page in a collection is opened only when
the policies of the collection pass as well.

```mermaid
flowchart LR
    request([request]) --> lang{language in<br/>the address?}
    lang -- "method parameter" --> prefix["/de"]
    lang -- "method session" --> none["no prefix"]
    prefix --> dir["/&lt;collection&gt;/&lt;collection&gt;"]
    none --> dir
    dir --> slug["/&lt;slug&gt;"]
    slug --> last{"last segment is<br/>a page, post or item?"}
    last -- yes --> render[render it]
    last -- "no, but a param page<br/>owns the directory" --> param[render the page<br/>with the rest as params]
    last -- no --> status[status page, 404]
```

- **The address of a page** is `<language prefix><collection slugs in their order>/<slug>`; the start page `index` is
  the language prefix alone (`/de` or `/`). `/index` and `/de/index` redirect there. The language prefix depends on
  the method of the language settings, see [Languages and translations](#languages-and-translations).
- **The last segment identifies the page.** Slugs are unique across pages, posts and the items of resources with an
  address, so hubsome needs no directory to find a page. An address of the slug alone (`/de/my-post` for a post in
  `/de/post/news`) is redirected to the full address, the query kept. A longer address that ends with the slug is
  answered as it is - it is not redirected.
- **An unpublished collection** is seen in the backend only: its slug drops out of the addresses of its pages and
  posts. Deleting a collection removes it from their addresses as well.
- **Slugs** are up to 50 characters and must not contain whitespace, `,`, `_`, `/`, `.` or umlauts. Reserved, because
  hubsome answers them itself: `download`, `passkey`, `password-reset`, `signin`, `signout`, `signup`, `share`, `index`,
  `assets`, `media`, `api`, `mcp`, `payment-webhook`, `@hubsome` and the namespace of the backend. Slugs are not
  translated: a page has one address per language, differing only by the prefix.
- **Param pages:** with "Respect request parameters", the segments after the slug are not an error but arrive at the
  page as `connection.request.param` (e.g. `/de/docs/install/step-2` for the page `install` gives `["step-2"]`). A
  param page in a collection also owns its directory: an address there that names no page or item (e.g. the slug of a
  deleted item) renders the param page with the rest of the address as params, so the page can say what is missing.
  With two param pages of the same directory depth, neither takes the address. An item rendered by a param page
  takes params as well (`/<item slug>/edit`).
- **Errors** render the status page with the status code of the error.
- **Extensions** answer their own addresses under `/<language>/e/<extension uuid>`, see
  [extensions.md](extensions.md).

## Tags

A tag (Settings → Tags) has a name (translatable), a slug, a description (cards that make html) and the flags
Published and Internal tag.

- **Tags** are set on pages and posts in two inputs: "Internal tags" and "Tags". Both are saved with the item.
- **Internal tags** are for the theme and the backend: the view and layout mappings under Settings → Theme render an
  item with an internal tag with another view or within another layout. The `list` card of the editor filters by the
  slug of a tag.
- **Unpublished tags** never reach the website: neither in the list of tags of the context nor among the tags of an
  item. The backend shows and saves them all.

## Navigations and sections

A navigation (Settings → Navigation) has a name, a title (translatable) and an identifier, by which the theme looks it
up - a theme that uses the old identifier no longer finds it after a change. A navigation made in the backend is one
of the website (type `frontend`).

- **Sections:** a navigation is a list of sections, each with a title (translatable), "Has subsections" and its items.
  Sections are moved by drag and drop at their handle or with "Move up" and "Move down".
- **Items** are pages and posts, in the order of the section; each item carries its address. Other links are not
  possible - a theme adds those itself.
- **In the theme:** every navigation with its sections and items is in the context of every page as `navigation`,
  see [themes.md](themes.md#the-template-context).

## Variables

A variable (Settings → Variables; "global" in the API and the hooks) is a value the theme reads by its identifier: a
name, an identifier, a value, a description and two options.

- **Capture translations:** the value can be translated into the other languages of the website on the Translations
  page and in the tab of the variable. Not for encrypted values.
- **Store encrypted:** the value is stored encrypted and never leaves the server - it can not be read in templates or
  through the API. For keys an extension reads on the server; see [secrets.md](secrets.md).
- A change of the identifier leaves templates that use the old one without a value.

## Files and media

hubsome keeps two stores. The **files** are the file browser ("Files" in the navigation): documents for download,
organized in folders. The **media** are the images that belong to an item - the cover of a page, the avatar of a
member, the pictures of a field - and the favicon and the banner of the website.

### Files

- **The file browser** shows a folder tree. Upload files, create folders, move, rename and delete them. A file has an
  alias and an alternative file name (shown to the person who downloads it), a description, its size, "Modified" and
  "Modified by".
- **Permissions:** the policies of a file decide who downloads it (see [member-access.md](member-access.md)).
- **Versions:** "Create variants automatically" (only for images) converts an upload into the configured formats and
  adds a scaled version for every image size of the settings, so a page loads the size that fits. The versions are
  listed with the file.
- **Download:** `/download/<uuid of the file>`. The policies of the file are checked for the visitor; a folder is
  delivered as a zip archive, and every file in it must pass its own policies. `?name=<name>` sets the file name of the
  download (the extension is kept). A failed download - no such file, policies not passed - redirects to `/error`
  instead of answering 404.
- **Files of fields:** a field of type `file` on a resource stores one file of the browser per item.
- **Sharing a file or a folder** with people without a signin is done with share links, see [members.md](members.md).

### Media

- **Types:** every item can have media of the types `avatar`, `cover` and `custom`; a field of type `media` or
  `multi_media` stores images of its item under the code of the field. The favicon and the banner of the website are set
  under Settings → System → General and belong to no item. So a field of type `media`, `multi_media` or `file` can not
  have the ID `favicon`, `banner` or `custom`. One from before has to be renamed before it takes an upload.
- **Addresses:** `/media/<resource>/<uuid of the item>/<type>/<name>.<extension>`. The media of a restricted page or
  post are served only to a signed-in visitor, and the media of an item only when its policies pass; otherwise 404.
  A link with `?v=<version>` - what the `media` helper writes - is cached by the browser for itself only, so a
  restricted image is not kept for others. An uploaded html, svg or xml file is served in a sandbox, so a script in it
  does not run on the origin of the website.
- **Image sizes:** Settings → System → Media & cache → Image sizes: a name and a width per size. The defaults are
  `s` 200, `m` 800 and `l` 2000 pixels wide. Every uploaded image of a type that is resized (covers, custom media,
  the banner, the images of fields and of the editor) is stored in these sizes and in the formats webp and png; the
  formats are fixed. An svg or a pdf (its first page) is rasterized for the sizes.
- **Favicon:** an uploaded favicon is written as png in 20, 50, 100 (`s`, `m`, `l`), 32 (the favicon itself), 180
  (Apple) and 192 and 512 pixels (the icons of the backend app).
- **In the theme:** the helper `media` picks a type, a size and a format and writes a url, a `picture` or a `source`
  element - see [helpers.md](helpers.md). The API offers the same with `GET /api/media/get`, see [api.md](api.md).

## The editor

The content of pages, posts and templates, the descriptions and the fields of type `editor` are lists of cards. Each
card is one block: a text, an image, a layout with cards inside. The cards of hubsome:

| Card | Group | What it is |
|---|---|---|
| Text | Text | Markdown with a visual editor |
| Markdown | Text | Markdown as source |
| Callout | Text | A box with a variant (info, tip, warning …), a title and text cards |
| FAQ | Text | Questions with answers of text cards, with schema.org `FAQPage` data unless switched off |
| Quote | Text | A quote (markdown) with the name, role and image of the person and a link to the source |
| Section | Layout | A band with a background, a width and a spacing, holding cards |
| Columns | Layout | Up to four columns of cards, stacked on small screens |
| Tabs | Layout | Tabs with a title and cards each |
| Hero | Layout | A large heading (h1 or h2) with an eyebrow, text, an image beside, behind or below it and up to two buttons |
| Table of contents | Layout | The headings of the content (h2, down to h3 or h4) as links. They get ids when the content is saved; headings of templates and of "Members only" are not listed |
| Members only | Layout | Cards for signed in members, the members of a policy (none chosen: nobody) or visitors who are not signed in, and other cards for everyone else - with a button to the page `signin` for visitors who are not signed in, if the theme has that page |
| Image | Element | An image of the media or a url, with alternative text, caption, size and a link |
| Button | Element | A label, a url, a variant and "opens in a new tab" |
| Separator | Element | A horizontal rule |
| Gallery | Element | Images of the media as a grid (2 to 4 columns) or a row to swipe, enlarged in a lightbox on a click unless switched off |
| Video | Element | A video of YouTube (played from youtube-nocookie.com) or Vimeo, a link with a preview image until it is played - nothing is loaded from the provider before. Or a video file (mp4, webm, ogg, mov, m4v) |
| Embed | Data | A page, post, article or promotion, rendered with a partial of the theme |
| Partial | Data | A partial of the kind `site` (Website) made in Settings → Templates, chosen by its name and always shown as it is now, with its css and js |
| List | Data | The latest items of a resource, optionally of a tag, with a sort, a limit and a layout |
| Downloads | Data | Files of the file browser with their name, type and size, linked to `/download/<uuid>`. A file the visitor does not pass the policies of is not listed |
| Buy button | Data | An article with its gross price and a button for `@hubsome/cart/add-article`; a link to the cart once it is in it (if set), "Sold out" or "Not enough in stock" from `cart_error` |
| Pricing table | Data | Articles side by side with a badge, what they include (markdown), the price with a label per month or year (a label only: Stripe bills by the plan, monthly by default) and a button: subscribe through Stripe (signed in members, everyone else signs in first), add to cart or a link |
| Sign-in form | Data | A signin with a link by email or with email and password (and the second factor), through the listeners of hubsome - a signin with a password opens the start page |
| Mermaid | Visual | A diagram, drawn in the browser |
| HTML | Code | Raw html |
| JSON | Code | Json, shown as code |
| CSS, JS | Code | Styles and scripts of the page |

An extension can add cards; they are edited as a form of their fields.

- **Who writes what:** every card that makes html is written by everyone who edits the content. The CSS, JS, Embed,
  Partial, List, Downloads, Members only, Buy button, Pricing table and Sign-in form cards - and the HTML card as a
  template - are for administrators only: a member or an API key without admin rights is refused when saving them, and a
  `{{` in their html or markdown is escaped, so it is shown as it is. The descriptions, excerpts and fields of type
  `editor` take the html cards only, no code or template cards.
- **Members only is not a lock:** the card decides what is rendered for the visitor, the search of the website leaves
  its content out. But the template of the page (its `html`) holds the content for every audience, and a theme or an
  API key that reads it sees it. Content that must stay secret belongs on a page or in a file with policies.
- **Texts for the visitor:** the texts the template cards bring ("Add to cart", "Sign in", the messages of the signin)
  are written in the default language of the website when the content is saved, with English and German as inline
  translations of `localize` - other languages are translated in the dictionary of the website. The labels of the
  buttons are fields of the cards.
- **Nesting:** a callout, a FAQ answer, a section, a column, a tab and members only hold cards themselves. Settings → Theme →
  "Content of the editor" → "Depth of nesting" limits how deep (3 by default: a section with columns with a FAQ; up to
  10). Content nested deeper is refused when it is saved.
- **Ordering:** cards are moved by drag and drop at their handle or with the move buttons, within the list they are
  in.
- **Images:** the image field of a card chooses an image of the media of the item or uploads one; the upload is stored
  as a custom media of the item in all sizes.
- **Settings of the editor** (Settings → Theme → "Content of the editor"):

| Setting | Key | What it does |
|---|---|---|
| Prefix of the classes | `setting.theme.editor.class_prefix` | The prefix of the classes and custom properties of the cards, `hs-` by default; lowercase letters, digits, `-` and `_`, empty for none. A change compiles the content of all pages and posts again |
| Depth of nesting | `setting.theme.editor.max_depth` | How many levels of cards within cards are allowed, 1 to 10 |
| Basic styles of the cards | `setting.theme.editor.default_styles` | `theme`: as the theme says, `on`: always deliver the styles of the cards a page shows, `off`: never |

- **Adding a card:** the plus in the head of a card, or a slash at the start of a text, opens the selection of cards.
  Its search has the focus and keeps the cards and patterns whose title or description contains what is typed; the
  arrows move between them, enter puts in the one marked (the first by default), escape closes the selection and
  goes back to the text.
- **Patterns:** the selection of cards ends with ready-made groups of cards ("Hero", "Image and text", "Three benefits", those of
  the theme and of extensions). A pattern puts in a copy that is changed like any other card.
- **Moving cards:** a card is dragged at its handle - within its editor, into a card that holds cards (a section, a
  column, a tab), out of it and between them. It is only taken where its type is allowed and the depth of nesting is kept.
- **The id of a card** (`id` of a block in the content) is given when the content is saved and stays the same while the card
  is edited or moved.
- **Translation:** text cards are translated as a whole, the fields marked for it of a card with fields (alternative
  text, caption, labels) one by one - on the Translations page and in the translations tab of the item.
- **For theme developers:** the markup, classes, styles and scripts of the cards, the partials for embedded items and
  lists and the cards of an extension are described in [extensions.md](extensions.md#cards-of-the-editor).

## Templates

A template (Settings → Templates) is content of the editor with an identifier, written in the backend instead of the
theme. Each has a type and a kind:

| Type | What it is |
|---|---|
| `view` | The content itself, e.g. of an email |
| `layout` | The frame around views |
| `partial` | A reusable part, included by its identifier |

| Kind | What it is for |
|---|---|
| `email` | The emails hubsome sends |
| `document` | The documents hubsome makes, so far the [invoice](commerce.md#invoices) |
| `site` | The website: partials for its pages and posts |

- **Emails:** the setup creates the email layout `index` and the views `signin`, `signup`, `password_reset`,
  `order_created`, `order_updated` and `order_cancelled`. Edit them to change the emails. "Inline CSS" writes the css
  of the template into the style attributes of the elements for email clients without support for style tags.
- **Preview:** the eye in the header of a template shows it rendered with example data next to the editor, as the
  preview of a page does (beside the editor or alone, in the width of a desktop, a tablet or a smartphone). Each change
  of the editor and of "Inline CSS" is shown after a short pause, nothing is saved. A view of an email is rendered as
  hubsome sends it, with its css (inlined, if the template says so); a layout around an example view; a partial of the
  kind `email` or `document` and a view of the kind `site` on their own; a view of a document (the invoice) as the PDF
  hubsome makes of it, with its header and footer. The example data is made up, nothing of the records of the instance:
  a signin, a signup and a password reset with their links and codes, a member, an order of two articles with its
  addresses and payment method, and its invoice - by the business that writes the invoices (Settings → Invoices), or by
  an example seller while there is none. A template that can not be rendered (e.g. a Handlebars error) shows why
  instead. The preview is served by the backend at `/<namespace>/template/preview?uuid=<uuid>` - its html without
  script, in a sandbox of its own, so a template can not act in the backend of the users who look at it. The draft is
  kept like the one of a page: for the session of the user, in memory, for an hour without a change.
- **Preview of a partial:** a partial of the kind `site` is shown on a page of the website instead, with the draft in
  its place - so with the layout, the styles and the scripts of the theme and the data of the page. It opens on the
  first page whose content includes it, also within another partial (the start page before the others), else on the
  start page, as the views of the theme may include it (e.g. a header). "Shown on" chooses another one. A page that does
  not show the partial (e.g. one a form shows once it is sent) gives way to the partial on its own in the layout of the
  theme. The preview scrolls to the partial, its cards are linked with the editor as the ones of a page. Only published
  pages without a signin are offered; the address carries `@hubsome-template-preview=<uuid>`, nobody but the session of
  the user gets the draft. The JS cards of the draft run as well.
- **CSS of a partial:** a CSS card of a partial of the kind `site` belongs to the pages that show the partial: its css
  is in their head once, however often the partial is on the page, before the css of the page itself. A page that does
  not show it (also one that includes it in a block that is not rendered) does not get it. The rules apply to the
  partial only, also `* { … }` - to its outermost elements and everything within them, including a partial or a block it
  shows: hubsome marks the outermost elements (`data-partial-scope`) and limits each selector to them. So a rule for
  `body` or `:root` has no effect; `:scope` selects the outermost elements, e.g. for variables, and `.dark .box` still
  finds a class around the partial. `@keyframes`, `@font-face`, `@property` and `@import` hold for the whole page, so
  give them names of their own. Text without an element around it is not styled. For a partial that is on every page
  (e.g. a header) a stylesheet of the theme is the better place, as the browser caches it.
- **JS of a partial:** a JS card of a partial of the kind `site` runs on the pages that show the partial - as a module,
  once for each page, however often the partial is on it. So let it look for all of its elements
  (`document.querySelectorAll`). A refresh does not run it again: what it brings is set up in the event `render` of
  `window.hubsome`, see [themes.md](themes.md#events). A page that does not show the partial does not get it.
- **The edit page** of a template has the editor and its preview in the tab "Content", the name, the ID, the type,
  the kind, the test email, the inheritance and "Inline CSS" in the tab "Visibility", and the versions in a tab of
  their own.
- **Test email:** the tile "Test email" of a template of the kind `email` or `document` sends it as it is in the
  editor - also what is not saved yet - with the same example data to the users chosen, the one signed in by
  default (one mail each, a user who is switched off gets none).
  It goes out from the default mailbox, with the subject "Test email: <name>" in the language of the backend of the
  user; a document comes as the PDF attached to it.
- **Partials** are registered with the engine of the website under their identifier, so a view of the theme includes
  them like a partial of its own. A new or changed partial is on the pages with the next request, without
  a restart. A partial is shown in the language of the page (or mail) it is in: its texts are translated like the ones
  of a page, a text without a translation stays in the default language.
- **In the content of a page or post** a partial is put in with the card "Partial" (or by its identifier in an HTML
  card, `{{> name}}`). The card keeps the partial when its identifier changes and shows nothing once the partial is
  deleted, is of another type or kind, or would be shown within itself. The partials of the theme
  (`views/partials`) are not offered. Its text is not part of the content, so the search of the website does not
  find the page by it.
- **Pages and posts render from the views of the theme**, never from a template. The kind `document` is for documents
  hubsome makes, so far the [invoice](commerce.md#invoices). The kind `site` is for the partials of the website, in
  pages and posts alike. Not yet: a view or layout of the kind `site` is stored but nothing renders it, and "Inherits
  from" is stored but not applied.
- **The templates of the setup keep their identifier, type and kind** - hubsome finds them by these, e.g. the invoice
  by `view`, `document` and `invoice`. Their content, name and "Inline CSS" can be changed, the three fields are shown
  read-only, and an update that changes one of them is refused (`template_default_locked`, `data.locked` names the
  fields). They can not be deleted either.
- A change of the identifier of a template of your own leaves the templates that use the old one, e.g. to include a
  partial by its name, without it - the card "Partial" follows the change.

## Custom resources and fields

A custom resource (Settings → Resources) is a content type of your own: a table with the fields you define, a list
and an edit page in the backend, an API path and, if you want, an address on the website for each item.

- **Templates:** a resource is built from a template, which decides the properties every item has: "Blank"
  (`shared`: name, slug, the address and the fields you add), `member` (items that can sign in, see
  [members.md](members.md)). The properties are created once with the resource; changing the template later
  neither adds nor removes any. To show an item on the website, use "Blank" and choose a page as the "Render Template"
  of the item.
- **Identifier:** the code names the table, the address in the backend (`/<namespace>/<code>`) and the path of the API
  (`/api/<code>`). A change renames all of them - links, templates and API clients that use the old one stop working. Codes
  that hubsome answers itself under `/api/` are refused. Everything kept under the code goes along: the fields, relations
  from and to the resource, images with their addresses in the content, translations, versions, the member access rules, the
  permissions of API keys, webhooks and, on the template `member`, the sign-ins, tokens and orders of its accounts. A
  resource an extension declares should keep its code: the extension creates it anew with the old one on the next start. Which codes are allowed: see [IDs](#ids).
- **Navigation group:** Contents, Profiles, Catalog or Hidden (reachable by its address only). Backend users need
  access to the group to open the resource; without a group, every backend user can.
- **The property that names an item** ("Identifier" under Structure) is shown in the overview and the avatar of an
  item and searched by the backend search.
- **Fields** (Settings → Fields) are added to custom resources and to pages, posts, members, articles and the other
  resources of hubsome. A field is reached by its ID, unique per resource (see [IDs](#ids)):

| Type | Stores | Notes |
|---|---|---|
| `text` | Text | |
| `html` | Text | Raw html |
| `editor` | Cards of the editor | The item carries the html of the cards as `<code>_html`, the css and js it needs as `<code>_css` and `<code>_js` |
| `json` | Any json value | Not translated |
| `variable` | Text up to 255 characters | |
| `integer` | A whole number | |
| `decimal` | A number with 4 decimals | |
| `decimal_precise` | A number with 8 decimals | |
| `boolean` | Yes or no | A checkbox |
| `select` | One item of another resource | "Source resource" - resolved to the item for the theme |
| `select_custom` | One of the options you define | "Source options" |
| `multi_select` | Several items of another resource | |
| `media` | One image of the item | |
| `multi_media` | Several images of the item | |
| `file` | One file of the file browser | |
| `date` | A date and time | Entered in the time zone of the browser. Through the API as ISO 8601 - without a zone it is in `APP_TIMEZONE` |
| `color` | A color | |

- **Flags of a field:** translatable (`localize`), unique, required, left out of the API (`api_exclude`) and a position
  that puts the field first in the backend (the lowest on top; fields without one follow in the order they were made).
- **Changing the ID** takes the values along, with everything kept under it: relations, images and files, translations,
  versions, the property that names an item, the member access rules and the settings of the API keys: the filter
  queries, and the fields of the resource under "Fields". A field list of a key that leaves fields out (globally or of
  another resource) leaves out the new ID as well and keeps the old one; a list of the only fields kept is changed for
  the resource of the field only. Templates and API clients that use the old ID have to be adjusted, and the addresses
  of the images change. A field an extension declares is created anew with
  its old ID on the next start, and one the member access rules of an extension name can not be changed.
- **A field stays with its resource.** To have it on another one, create a new field there.
- **Changing the type** keeps the column with its values. A field of type `editor` or `json` can not become a type
  stored otherwise, nor the other way round - create a new field then. The same goes for `date`: a text field can become one
  and back again (its column stays text), a field created as `date` keeps its type.
- **Addresses of items:** an item of a resource with a slug and a "page" chosen gets an address of its own:
  `<language prefix><collections of that page>/<slug of the item>`. The page renders it with the item as its context;
  the slug of the item takes the place of the one of the page. An unpublished item answers 403, unless a preview token
  of the item is given. The items with an address are in the sitemap and `llms.txt`.
- **Preview:** the eye in the header of an item shows its page - the render template with the item as its context -
  next to its fields, with the values as they are in the form: each change is shown after a short pause, nothing is
  saved. The values are those the theme gets: the cards of an editor field with their html (`<code>_html`), the item
  of a select, the items of a multi select, numbers, dates and json. Images and files are saved as they are uploaded.
  The address, the render template and the status are the saved ones - the eye is only there once a render
  template is saved, and the preview needs a slug as well. An unpublished item has a preview. As on the website, the page of an item needs a
  member access rule that lets visitors read the resource - without one, the preview shows "Page not found". The
  draft is kept for the session of the user like the one of a page and shown on the address of the item with
  `?@hubsome-content-preview=1`, to nobody else.
- **The theme** reads the items of every resource from its context and renders an item page with the fields of the
  item - see [themes.md](extensions.md#custom-resources-and-addresses).

## Languages and translations

- **Available languages:** Settings → System → Language → "Available languages" lists the languages of the website,
  chosen from the countries with a locale (Settings → Countries). The first one is the default language - the one the
  content is written in and the source of the translations.
- **Language in the address** ("Method", `setting.core.language.method`):
  - **In the address** (`parameter`): every address starts with the language, `/de/page`. An address without it is
    redirected to the language the visitor prefers.
  - **Not in the address** (`session`): the addresses carry no language. The language is the one of the visitor and is
    switched with `?locale=<code>` once, or by the theme for the session. An address with a language in front (from
    the time the addresses carried it) redirects to the one without.
- **The language a visitor prefers:** the cookie `locale` if the theme sets one, else the session, else the browser
  (`de-AT` matches `de`), else the default language. A page without a translation falls back to the default language.
- **The Translations page** (Settings → Translations) lists every term of the website in a table with one column per
  language: the interface terms (texts a theme writes with the `localize` helper) and the content terms (the
  translatable properties of the records). Filter them by "Interface terms", "Content terms" and "Not translated".
  Each edit page of a page, post or other record also has a tab with its translatable fields in every other language.
- **Translating with AI:** "Translate missing with AI" on the Translations page and in the translations tab fills the
  empty fields with suggestions from the source language, card by card for the content of the editor; nothing is saved
  until you save. The AI assistant can translate all missing terms of a language in one background job - that one
  saves on its own, only into empty translations. Both need an AI instance, see [ai.md](ai.md).
- **What is translatable:** the titles, descriptions, contents and meta texts of pages and posts, the names and
  descriptions of tags, the titles of navigations and sections, variables marked for it, templates, the names and
  descriptions of articles and units, files, countries, resources and every field marked `localize`. Slugs,
  identifiers and the values of `json` fields are not translated. In html it is the text between the
  tags and the attributes with text for people (`alt`, `title`, `placeholder`, `aria-label`, `aria-description`), unless
  a template expression is in the attribute.
- **For theme developers:** how a theme writes texts in several languages and switches the language is in
  [themes.md](themes.md#language).

## Search

- **The backend** searches as you type across all resources: a substring, case-insensitive, over the identifiers,
  reference numbers, names, titles, descriptions, slugs and addresses of the records and the property that names the
  items of each custom resource. The results are limited to what the role of the user may open.
- **The website** searches with the core listener `@hubsome/search` (see [themes.md](themes.md#listeners-of-hubsome), the default
  theme has an example in `views/search.hbs`) or the hook `search/frontend`. An item is found when every word of the query
  is in it - whatever the case, the accents or the spelling of an umlaut (`mueller` finds `Müller`). The best comes first:
  a hit in the title counts more than one in the text, a whole word more than a part. It
  searches what the visitor may read (pages and posts by title, content, meta description, slug and address, posts
  also by their excerpt; articles, businesses and files by their names and descriptions) and skips every page and post marked "Exclude from search". The `search`
  helper of the templates filters any list by a term in the template - it knows nothing of that flag. The content of
  the cards Members only is not searched, and it is cut out of the `html` of the pages and posts the hook returns. See
  [helpers.md](helpers.md) and [extensions.md](extensions.md).

## SEO and AI files

hubsome answers these addresses itself, in the default language, before the language detection and before the private
mode - a private website still publishes them.

| Address | Content | Settings (Settings → System → SEO & AI) |
|---|---|---|
| `/sitemap.xml` | Every published page and post that is not restricted and not excluded from the sitemap, and every published item with an address of its own, with the date of its last change and `monthly`. The policies of a page are not considered | - |
| `/robots.txt` | The crawler directives, one group per robot type with its allow and disallow paths, and the line `Sitemap: <root url>/sitemap.xml` | "Crawler directives" - the robot type is the name a crawler announces itself with, `*` for every one; suggestions name search engines, AI search and AI training crawlers |
| `/feed.xml`, `/rss.xml` | The latest 30 posts as an Atom and an RSS feed: those the sitemap lists, with their excerpt, authors and public tags. `?locale=<code>` gives another language, `?tag=<slug>` the posts with a tag. The head of every page names both | "Feed of the posts" |
| `/llms.txt` | A markdown index for language models: the name of the website, a summary, the languages, then the pages, the posts and the items of each resource with their descriptions - what the sitemap lists, minus `signin`, `signup`, `password-reset`, `share` and `status` | "llms.txt active" and "Summary"; without a summary the meta description or description of the start page |
| `/.well-known/ai-catalog.json` | A catalog that tells AI agents where the `llms.txt` is and, if chosen, the MCP server | "Enabled" and "List the MCP server" |
| `/.well-known/mcp/server-card.json` | The card of the MCP server: its endpoint `/mcp` and that it needs a bearer token | Only with "List the MCP server" |

- The crawler directives are a request that reputable crawlers follow, not a block.
- Listing the MCP server makes its address known; using it still requires an API token, see [mcp.md](mcp.md).
- The catalog and the server card are cached for an hour and readable from every origin.

## Private mode and maintenance

- **Private mode** (Settings → System → Access & connections → "Private access"): with "Enabled", every page of the
  website shows the view `private` of the theme instead of its content, until the visitor enters one of the passwords
  of the list. The passwords are stored encrypted. The theme's private view posts the input `password` to the listener
  `@hubsome/signin/request-private-access`; a wrong password sets the temp value `private_access_error`. The access is
  kept in the session. Without a password in the list nobody gets in - add at least one.
- **Who bypasses it:** a preview token opens its page, and a share link opens what it shares. A signed-in member does
  not bypass it.
- **What it holds back:** without the password `sitemap.xml`, the feeds, `llms.txt`, the AI catalog and the server card
  answer 404. `robots.txt` asks every crawler to stay away (`Disallow: /`), for everyone and without the line of the
  sitemap, and the private view is sent with `X-Robots-Tag: noindex, nofollow`. The view gets no page in
  `connection.request.site`, so its title tells nothing of the page behind it. No setting is changed by this: the
  directives, the feeds, `llms.txt` and the catalog are as they were set once private mode is switched off. The backend
  notes it in their cards meanwhile.
- **What it does not hold back:** the API, the MCP server, the assets and the media - apps and mails load the media
  without a session, so an image is served to anyone who knows its address.
- A website search engines know already may stay in their results for a while, as they are asked not to visit it.
- **Maintenance mode** (Settings → System → General → "Maintenance mode", or `PATCH /api/setting/maintenance` with
  `{ active, message }`): every address of the website answers 503 with `Retry-After: 3600` and renders the view
  `maintenance` of the theme with `status` and `maintenance.message`. Users signed in to the backend see the website as
  it is. The backend, `/api`, `/mcp`, the assets and the media keep working. While hubsome boots, every address is
  redirected to `/`, which shows the same view with the progress.
- **Redirects** (Settings → System → Redirects, or `PATCH /api/setting/router`), stored in `setting.core.router`:
  - `routes`: a list of `{ url_source, url_target, http_status, active }`. The source is a path of the website without
    query and anchor (not below `/api`, `/mcp` or the backend). The target is a path or an `http(s)://` address of
    another website. A source is matched case-insensitively and without a trailing slash; a source without language
    prefix also matches below every language, and an internal target keeps that prefix. The query of the request is
    carried over when the target has none. Two redirects at the same source, a redirect to itself and redirects that
    lead in a circle are refused with 422.
  - `http_status`: `301` permanent, `308` permanent and keeps the method, `302` temporary, `307` temporary and keeps
    the method. 301 and 302 answer GET and HEAD only, 307 and 308 every method.
  - `active`: off keeps the list but follows none of it.
  - `automatic`: `{ active, http_status }`. When the address of a page, a post, an article, a business, a member or an
    item of a custom resource changes (slug, collection, the page it is shown on), a redirect from the old address to
    the new one is added with `automatic: true` and the item named in `resource` and `resource_uuid`. A chain is
    flattened (A → B, then B → C gives A → C), a redirect at an address that is used again is removed, and a
    redirect someone set by hand at the old address is kept. Automatic redirects are stored without language prefix.
  - The redirects apply to the website only and come after the maintenance mode and before the pages. A page that
    lives at a source wins over its redirect only once the automatic cleanup removes it; a manual redirect wins.

## History and events

Every create, update (with the fields that changed), delete, upload of media and share of a record is recorded as an
event with the user or member who did it. Secrets in a change are recorded as "[redacted]".

- **Dashboard:** the tile "History" lists the latest 60 events of all resources, and the activity chart counts the
  events and signins per day (per week from 60 days on).
- **Retention:** the environment variable `EVENT_RETENTION_DAYS` says how long events are kept - 0 keeps them forever,
  otherwise at least 31 days. Older events and the logged webhook deliveries are deleted once a night. See
  [operations.md](operations.md).
- **Versions** of pages, posts, templates and, if switched on, custom resources are kept on their own, see [Versions](#versions).
- **Extensions and webhooks** react to events, see [extensions.md](extensions.md) and [integrations.md](integrations.md).

## The backend app

The backend is a progressive web app: installed from the browser, it opens in a window of its own with the name
"<site name> - Backend" and the favicon in 192 and 512 pixels as its icons. The manifest and the service worker are
served under the namespace of the backend (`/<namespace>/manifest.webmanifest`, `/<namespace>/service-worker.js`) and
cover the backend only; the website is not an app. A favicon uploaded before these sizes existed has no icons for the
app - upload it again.

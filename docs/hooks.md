# Hooks

<!-- generated from the code of hubsome by docs/hooks.mjs - change hooks.json next to it or the code, not this file -->

Every hook of hubsome that listeners and extensions are handed, with its signature and what it does: the same functions the backend uses. A listener and an extension call them through their utility, `utility.hook["<area>/<action>"](…)`; how they get there is in [themes.md](themes.md#hooks) and [extensions.md](extensions.md).

This document is generated from the code of hubsome with every release, so the signatures always match the version it ships with. The types in them are those of the package `@hubsome/types`: every hook links the ones it names to [types.md](types.md), and the most used hooks show an example - code that is checked by the compiler with every release as well.

- **Events:** a hook marked with "records" writes that event into the history, in the name of whoever triggered the listener - which webhooks and the event handlers of extensions then receive (see [extensions.md](extensions.md#events-for-extensions)). `{ event: false }` as the options of `shared/*`, `share/*` and `file/media/*` writes without one.
- **Errors:** a hook that refuses throws a status error with `code` (the HTTP status), `reason` (a stable name such as `two_factor_required`), `message` and sometimes `data`. The entries below name what a caller can meet and react to.
- **Updates write the whole item:** the `update` hooks save every field of an item, so a field left out is emptied or set to its default. Read the item first and pass it back changed. For the items of a custom resource, `shared/patch` changes only the fields given.
- **Member access:** in a listener of an extension with `"member_access": { "enforce": true }`, the hooks of resources read and write as the member of the session (see [member-access.md](member-access.md)).
- **Not available** are the internal hooks: the ones behind the API routes, rendering a page, the private mode, guests, the member access rules of the backend, the linkage, the steps of the signin with a passkey and the webhook of the payment providers.

## Contents

1. [Content](#content)
2. [Commerce](#commerce)
3. [Members and access](#members-and-access)
4. [AI](#ai)
5. [Administration](#administration)
6. [System and utilities](#system-and-utilities)

## Content

[Pages](#pages) · [Posts](#posts) · [Collections](#collections) · [Tags](#tags) · [Navigations](#navigations) · [Sections of a navigation](#sections-of-a-navigation) · [Variables](#variables) · [Files](#files) · [Templates](#templates) · [Fields](#fields) · [Custom resources](#custom-resources) · [Items of a custom resource](#items-of-a-custom-resource) · [Translations](#translations) · [Share links](#share-links) · [Scheduled publications](#scheduled-publications) · [Versions](#versions) · [Search](#search)

### Pages

The fields, the API and the events of pages are in [resources.md](resources.md#pages).

<a id="page-create"></a>

**`page/create`** - records `page.create`

```ts
utility.hook["page/create"](pageData: PageInsert): Promise<Page>
```

Creates a page from the fields given and returns it. The `slug` must be free across pages, posts and items with an address, not reserved and without invalid characters (see [content.md](content.md#collections-and-addresses)).

- **Types:** [PageInsert](types.md#pageinsert), [Page](types.md#page)
- **Throws:** `missing slug`
- **Throws:** `missing created_by`
- **Throws:** `invalid character` - the slug holds whitespace, `,`, `_`, `/`, `.` or an umlaut
- **Throws:** `reserved` - the slug is one hubsome answers itself
- **Throws:** `<resource> with slug '<slug>' already exists` - the slug is taken
- **Note:** Collections, tags, policies and the values of custom fields are not taken here - set them with `page/update`.

Example:

```ts
// a page with its content as editor cards - its collections, tags and custom fields are set with page/update
const page = await utility.hook["page/create"]({
    slug: "membership",
    title: "Membership",
    meta_title: "Become a member",
    meta_description: "What a membership of the club costs and what it brings",
    content: [{ type: "html", data: "<section><h1>Membership</h1><p>…</p></section>" }],
    published: false,
    created_by: EXTENSION
});
// → { uuid: "3b7d…", slug: "membership", title: "Membership", url: "/membership", published: false,
//     html: "<section><h1>Membership</h1>…", collection: null, tag: null, policy: null, … }
```

<a id="page-delete"></a>

**`page/delete`**

```ts
utility.hook["page/delete"](uuid: ResourceUUID, resourceCode?: ResourceIdentifier): Promise<void>
```

Deletes a page by its uuid along with its media and its links to collections, tags, policies and navigations.

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Throws:** `page with uuid <uuid> not found`
- **Throws:** `trying to delete default page` - one of `index`, `signin`, `signup`, `share` and `status`
- **Note:** `resourceCode` changes only the resource the event is recorded for; the page is always looked up among the pages.

Example:

```ts
// the pages index, signin, signup, share and status can not be deleted
await utility.hook["page/delete"](pageUuid);
// → nothing
```

<a id="page-initialize"></a>

**`page/initialize`**

```ts
utility.hook["page/initialize"](
    pageData: PageInsert & {
        collection?: ResourceUUID[] | null;
        tag?: ResourceUUID[] | null;
        policy?: ResourceUUID[] | null;
    },
    options?: InitializeOptions & {
        file?: {
            html?: string;
            css?: string;
            js?: string;
            watch?: boolean;
        };
    }
): Promise<Page | void>
```

Creates the page, or updates the one with this `uuid` or else this `slug` - for the pages an extension or a theme brings. An existing page keeps what is not given; collections, tags and policies (as uuids) are taken when given and kept when left out.

- **Types:** [PageInsert](types.md#pageinsert), [ResourceUUID](types.md#resourceuuid), [InitializeOptions](types.md#initializeoptions), [Page](types.md#page)
- **Returns:** The page - or nothing when it exists and none of the values given differs from it.
- **Throws:** `page is missing uuid or slug as identifier`
- **Throws:** `no creating resource defined` - `created_by` is missing with the mode `merge`
- **Note:** `options.file` reads the content from an html, a css and a js file, which replace the content of the page. With `watch`, every change of a file is written to the page again as long as hubsome runs.
- **Note:** `options.mode: "merge"` keeps what was changed in the backend, property by property, and offers the version of the extension there - see [Content the backend may change](extensions.md#content-the-backend-may-change). It needs `created_by`. Without a `uuid`, a page whose slug was changed in the backend is found by the slug the extension delivered.

Example:

```ts
// the page an extension brings, in its init: created on the first boot, brought up to date on every other one.
// the uuid is fixed, so the page is found again even after an admin changed its slug
await utility.hook["page/initialize"](
    {
        uuid: "1d8f3c62-0b4e-4a51-9c0d-7e2f6a5b3c11",
        slug: "support",
        title: "Support",
        meta_description: "How to support the project",
        published: true,
        sitemap_exclude: false
    },
    {
        file: {
            html: path.join(import.meta.dirname, "pages", "support.html"),
            css: path.join(import.meta.dirname, "pages", "support.css")
        }
    }
);
// → the page as cache/get-resource-by-key returns it - nothing when it existed and nothing changed
```

<a id="page-update"></a>

**`page/update`**

```ts
utility.hook["page/update"](pageData: PageUpdate): Promise<Page>
```

Saves a page found by its `uuid` as given, with its collections, tags, policies and the values of its custom fields, and returns it.

- **Types:** [PageUpdate](types.md#pageupdate), [Page](types.md#page)
- **Throws:** `can not find page with uuid <uuid>`
- **Throws:** `no slug provided`
- **Throws:** the errors of the slug, see `page/create`
- **Throws:** `signin page must not be restricted`
- **Throws:** `field "<name>" (<code>) is required and must have a value`
- **Note:** Pass the whole page: texts left out are emptied, flags left out are off (an unpublished page), and `collection`, `tag` and `policy` left out remove all of them. Custom fields left out stay as they are. For a partial change use `shared/patch`.

Example:

```ts
// publish a page and give it a tag - the whole page is passed, so it is read first. collection, tag and policy
// are passed as uuids, everything else as it is
const { collection, tag, policy, field, ...page } = utility.hook["cache/get-resource-by-key"]<Page>("page", "uuid", pageUuid);
const updated = await utility.hook["page/update"]({
    ...page,
    published: true,
    collection: collection?.map(item => item.uuid) ?? null,
    tag: [...(tag ?? []).map(item => item.uuid), tagUuid],
    policy: policy?.map(item => item.uuid) ?? null,
    updated_by: EXTENSION
});
// → { uuid: "3b7d…", slug: "membership", published: true, tag: [{ uuid: "c09a…", name: "Club", … }], … }
```

### Posts

The fields, the API and the events of posts are in [resources.md](resources.md#posts).

<a id="post-create"></a>

**`post/create`** - records `post.create`

```ts
utility.hook["post/create"](postData: PostInsert): Promise<Post>
```

Creates a post from the fields given and returns it. The `slug` is checked like the one of a page.

- **Types:** [PostInsert](types.md#postinsert), [Post](types.md#post)
- **Throws:** `missing slug`
- **Throws:** `missing title`
- **Throws:** `missing created_by`
- **Throws:** the errors of the slug, see `page/create`
- **Note:** Collections, tags, policies, authors and the values of custom fields are not taken here - set them with `post/update`.

Example:

```ts
// a post, published right away with the date it shows - its authors, collections and tags are set with
// post/update
const post = await utility.hook["post/create"]({
    slug: "summer-party-2027",
    title: "Our summer party 2027",
    excerpt: "<p>Save the date: July 3rd, in the garden of the club house.</p>",
    content: [{ type: "markdown", data: "# Summer party\n\nWe start at 6 pm …" }],
    published: true,
    featured: true,
    published_at: "2027-05-14T08:00:00.000Z",
    created_by: EXTENSION
});
// → { uuid: "a51e…", slug: "summer-party-2027", title: "Our summer party 2027", url: "/summer-party-2027",
//     published: true, featured: true, excerpt_html: "<p>Save the date: …</p>", author: null, … }
```

<a id="post-delete"></a>

**`post/delete`**

```ts
utility.hook["post/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a post by its uuid along with its media and its links to collections, tags, policies, authors and navigations.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Throws:** `post with uuid <uuid> not found`

Example:

```ts
await utility.hook["post/delete"](postUuid);
// → nothing
```

<a id="post-update"></a>

**`post/update`**

```ts
utility.hook["post/update"](postData: PostUpdate): Promise<Post>
```

Saves a post found by its `uuid` as given, with its collections, tags, policies, authors and the values of its custom fields, and returns it.

- **Types:** [PostUpdate](types.md#postupdate), [Post](types.md#post)
- **Throws:** `can not find post with uuid <uuid>`
- **Throws:** the errors of the slug, see `page/create`
- **Throws:** `field "<name>" (<code>) is required and must have a value`
- **Note:** Pass the whole post: texts and `published_at` left out are emptied, flags left out are off (an unpublished post), and `collection`, `tag`, `policy` and `author` left out remove all of them. Custom fields left out stay as they are. For a partial change use `shared/patch`.

Example:

```ts
// name the author of a post and put it into a collection - read first, as the whole post is passed. a custom
// field is set by its code (here `reading_time`, a field created with field/create)
const { collection, tag, policy, author, field, ...post } = utility.hook["cache/get-resource-by-key"]<Post>("post", "uuid", postUuid);
const updated = await utility.hook["post/update"]({
    ...post,
    collection: [collectionUuid],
    tag: tag?.map(item => item.uuid) ?? null,
    policy: policy?.map(item => item.uuid) ?? null,
    author: [authorUuid],
    field: [{ code: "reading_time", value: 4 }],
    updated_by: EXTENSION
});
// → { uuid: "a51e…", url: "/news/summer-party-2027", collection: [{ slug: "news", … }],
//     author: [{ uuid: "f3c8…", … }], … }
```

### Collections

The fields, the API and the events of collections are in [resources.md](resources.md#collections).

<a id="collection-create"></a>

**`collection/create`** - records `collection.create`

```ts
utility.hook["collection/create"](collectionData: CollectionInsert): Promise<Collection>
```

Creates an item of [Collections](resources.md#collections) from the fields given and returns it.

- **Types:** [CollectionInsert](types.md#collectioninsert), [Collection](types.md#collection)

Example:

```ts
// a collection of posts - a post in it is found at /news/<slug of the post>
const collection = await utility.hook["collection/create"]({
    slug: "news",
    type: "post",
    published: true,
    created_by: EXTENSION
});
// → { uuid: "7e20…", slug: "news", type: "post", published: true, default: false, … }
```

<a id="collection-delete"></a>

**`collection/delete`** - records `collection.delete`

```ts
utility.hook["collection/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a collection by its uuid and takes it out of the addresses of its pages and posts.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Throws:** `collection with uuid <uuid> not found`

Example:

```ts
// its pages and posts stay - at an address without the collection
await utility.hook["collection/delete"](collectionUuid);
// → nothing
```

<a id="collection-update"></a>

**`collection/update`** - records `collection.update`

```ts
utility.hook["collection/update"](collectionData: CollectionUpdate): Promise<Collection>
```

Saves a collection found by its `uuid` as given, with its policies, and returns it. Its pages and posts get their new addresses.

- **Types:** [CollectionUpdate](types.md#collectionupdate), [Collection](types.md#collection)
- **Note:** Pass the whole collection: `published` left out becomes true, and `policy` left out removes every policy of the collection. For a partial change use `shared/patch`.

Example:

```ts
// rename a collection - the posts in it get their new addresses (/updates/…). the whole collection is passed:
// its policies as uuids, or they are removed
const collection = utility.hook["cache/get-resource-by-key"]<Collection>("collection", "uuid", collectionUuid);
const updated = await utility.hook["collection/update"]({
    uuid: collection.uuid,
    slug: "updates",
    type: collection.type,
    published: collection.published,
    policy: collection.policy?.map(item => item.uuid) ?? [],
    updated_by: EXTENSION
});
// → { uuid: "7e20…", slug: "updates", type: "post", … }
```

### Tags

The fields, the API and the events of tags are in [resources.md](resources.md#tags).

<a id="tag-create"></a>

**`tag/create`** - records `tag.create`

```ts
utility.hook["tag/create"](tagData: TagInsert): Promise<Tag>
```

Creates an item of [Tags](resources.md#tags) from the fields given and returns it.

- **Types:** [TagInsert](types.md#taginsert), [Tag](types.md#tag)

Example:

```ts
// an internal tag is for the backend and extensions only - it is not delivered to themes and the api
const tag = await utility.hook["tag/create"]({
    name: "Events",
    slug: "events",
    internal: false,
    published: true,
    created_by: EXTENSION
});
// → { uuid: "c09a…", name: "Events", slug: "events", internal: false, published: true, description: null, … }
```

<a id="tag-delete"></a>

**`tag/delete`** - records `tag.delete`

```ts
utility.hook["tag/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes an item of [Tags](resources.md#tags) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

Example:

```ts
await utility.hook["tag/delete"](tagUuid);
// → nothing
```

<a id="tag-update"></a>

**`tag/update`** - records `tag.update`

```ts
utility.hook["tag/update"](tagData: TagUpdate): Promise<Tag>
```

Saves a tag found by its `uuid` as given and returns it.

- **Types:** [TagUpdate](types.md#tagupdate), [Tag](types.md#tag)
- **Note:** Pass the whole tag: `slug` and `description` left out are emptied, `internal` and `published` left out are off. For a partial change use `shared/patch`.

Example:

```ts
// give a tag a description - the whole tag is passed, what is left out is emptied
const tag = utility.hook["cache/get-resource-by-key"]<Tag>("tag", "uuid", tagUuid);
const updated = await utility.hook["tag/update"]({
    uuid: tag.uuid,
    name: tag.name,
    slug: tag.slug,
    description: [{ type: "markdown", data: "Everything that happens in the club" }],
    internal: tag.internal,
    published: tag.published,
    updated_by: EXTENSION
});
// → { uuid: "c09a…", name: "Events", description: [{ type: "markdown", … }], description_html: "<p>…</p>", … }
```

### Navigations

The fields, the API and the events of navigations are in [resources.md](resources.md#navigations).

<a id="navigation-create"></a>

**`navigation/create`** - records `navigation.create`

```ts
utility.hook["navigation/create"](navigationData: NavigationInsert): Promise<Navigation>
```

Creates an item of [Navigations](resources.md#navigations) from the fields given and returns it.

- **Types:** [NavigationInsert](types.md#navigationinsert), [Navigation](types.md#navigation)
- **Throws:** `invalid navigation id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)

Example:

```ts
// an empty navigation of the website - its sections are written with navigation/update. a theme finds it by
// its code
const navigation = await utility.hook["navigation/create"]({
    type: "frontend",
    code: "footer",
    name: "Footer",
    title: "More",
    created_by: EXTENSION
});
// → { uuid: "5d42…", type: "frontend", code: "footer", name: "Footer", title: "More", section: [], … }
```

<a id="navigation-delete"></a>

**`navigation/delete`** - records `navigation.delete`

```ts
utility.hook["navigation/delete"](navigationUuid: ResourceUUID): Promise<void>
```

Deletes a navigation by its uuid along with its sections.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item

Example:

```ts
// its sections go with it, its pages and posts stay
await utility.hook["navigation/delete"](navigationUuid);
// → nothing
```

<a id="navigation-initialize"></a>

**`navigation/initialize`**

```ts
utility.hook["navigation/initialize"](
    navigationData: NavigationInitialize,
    options?: InitializeOptions
): Promise<Navigation>
```

Brings a navigation to the state an extension or a theme defines: creates it when none has this `uuid` or else this `code`, otherwise overwrites its name, title and sections when they differ - with `options.mode: "merge"` only those not changed in the backend. The sections are taken in the order given, each with its pages and posts in the order given.

- **Types:** [NavigationInitialize](types.md#navigationinitialize), [InitializeOptions](types.md#initializeoptions), [Navigation](types.md#navigation)
- **Returns:** The navigation - unchanged when it already matches.
- **Throws:** `navigation is missing code`
- **Throws:** `no creating resource defined` - `created_by` is missing
- **Note:** With the mode `sync` (the default) changes made in the backend are reverted on the next start. `merge` keeps them, property by property - the sections count as one - and offers the version of the extension in the backend, see [Content the backend may change](extensions.md#content-the-backend-may-change). A navigation meant to be maintained in the backend alone is created once with `navigation/create` instead.
- **Note:** Existing sections are kept by their position and updated; surplus ones are deleted. `title` defaults to `name`.

<a id="navigation-update"></a>

**`navigation/update`** - records `navigation.update`

```ts
utility.hook["navigation/update"](navigationData: NavigationUpdate): Promise<Navigation>
```

Saves a navigation found by its `uuid` with its sections and returns it. Each entry of `section` with a `uuid` updates that section, one without creates it, and every section that is not listed is deleted.

- **Types:** [NavigationUpdate](types.md#navigationupdate), [Navigation](types.md#navigation)
- **Throws:** `invalid navigation id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)
- **Throws:** `no updating resource defined` - `updated_by` is missing
- **Note:** Leaving out `section` deletes every section of the navigation. A `title` left out is emptied.

Example:

```ts
// the sections of a navigation with their pages and posts, in their order: a section with a uuid is updated,
// one without is created, one not listed is deleted. here the sections stay and a new one is added
const navigation = utility.hook["cache/get-resource-by-key"]<Navigation>("navigation", "uuid", navigationUuid);
const updated = await utility.hook["navigation/update"]({
    uuid: navigation.uuid,
    type: navigation.type,
    code: navigation.code,
    name: navigation.name,
    title: navigation.title,
    updated_by: EXTENSION,
    section: [
        ...navigation.section.map(section => ({
            uuid: section.uuid,
            title: section.title,
            subdivided: section.subdivided,
            position: section.position,
            item: section.item?.map(item => ({ uuid: item.uuid, resource: item._resource })) ?? null
        })),
        {
            title: "Club",
            position: navigation.section.length + 1,
            item: [{ uuid: pageUuid, resource: "page" }, { uuid: postUuid, resource: "post" }]
        }
    ]
});
// → { uuid: "5d42…", code: "footer", section: [ …, { uuid: "0b6e…", title: "Club", item: [{ slug: "membership", … },
//     { slug: "summer-party-2027", … }], … }], … }
```

### Sections of a navigation

The fields, the API and the events of sections of a navigation are in [resources.md](resources.md#sections-of-a-navigation).

<a id="section-create"></a>

**`section/create`** - records `section.create`

```ts
utility.hook["section/create"](
    sectionData: SectionInsert & {
        item?: { uuid: ResourceUUID; resource: "page" | "post" }[] | null;
    },
    navigationUuid: ResourceUUID
): Promise<Section>
```

Creates a section in the navigation `navigationUuid` with its pages and posts (`item`, in their order) and returns it.

- **Types:** [SectionInsert](types.md#sectioninsert), [ResourceUUID](types.md#resourceuuid), [Section](types.md#section)
- **Note:** The navigation the theme sees is not refreshed: the section shows after the next `navigation/update`, which is the usual way to write sections.

Example:

```ts
// one section in a navigation - the theme sees it after the next navigation/update, which usually writes the
// sections instead
const section = await utility.hook["section/create"](
    {
        title: "Legal",
        subdivided: false,
        position: 3,
        item: [{ uuid: pageUuid, resource: "page" }],
        created_by: EXTENSION
    },
    navigationUuid
);
// → { uuid: "0b6e…", title: "Legal", subdivided: false, position: 3, item: [{ slug: "imprint", … }], … }
```

<a id="section-delete"></a>

**`section/delete`** - records `section.delete`

```ts
utility.hook["section/delete"](sectionUuid: ResourceUUID): Promise<void>
```

Deletes a section by its uuid and its links to its navigation and its pages and posts.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Note:** The navigation the theme sees is not refreshed: the change shows after the next `navigation/update`.

Example:

```ts
await utility.hook["section/delete"](sectionUuid);
// → nothing - the theme sees the change after the next navigation/update
```

<a id="section-update"></a>

**`section/update`** - records `section.update`

```ts
utility.hook["section/update"](
    sectionData: SectionUpdate & {
        item?: { uuid: ResourceUUID; resource: "page" | "post" }[] | null;
    }
): Promise<Section>
```

Saves a section found by its `uuid` as given, with its pages and posts (`item`, in their order), and returns it.

- **Types:** [SectionUpdate](types.md#sectionupdate), [ResourceUUID](types.md#resourceuuid), [Section](types.md#section)
- **Throws:** `section with uuid <uuid> not found`
- **Note:** Pass the whole section: `title` and `position` left out are emptied, `subdivided` is off, and `item` left out removes every page and post of the section.
- **Note:** The navigation the theme sees is not refreshed: the change shows after the next `navigation/update`.

Example:

```ts
// the whole section: its pages and posts in their order - what is left out is removed
const section = await utility.hook["section/update"]({
    uuid: sectionUuid,
    title: "Legal",
    subdivided: false,
    position: 3,
    item: [{ uuid: pageUuid, resource: "page" }, { uuid: postUuid, resource: "post" }],
    updated_by: EXTENSION
});
// → { uuid: "0b6e…", title: "Legal", item: [{ … }, { … }], … }
```

### Variables

The fields, the API and the events of variables are in [resources.md](resources.md#variables).

<a id="global-create"></a>

**`global/create`** - records `global.create`

```ts
utility.hook["global/create"](
    globalData: GlobalInsert,
    options?: { cache_rebuild?: boolean }
): Promise<Global | void>
```

Creates a variable and returns it. With `encrypt` on, `value` is stored encrypted (see [content.md](content.md#variables)).

- **Types:** [GlobalInsert](types.md#globalinsert), [Global](types.md#global)
- **Returns:** The variable, or nothing with `options.cache_rebuild: false`.
- **Throws:** `invalid global id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)
- **Note:** `options.cache_rebuild: false`, for many variables in a row, also skips the event and the translation of the value: the variable reaches themes and listeners only when the variables are loaded again, at the latest after a restart.

Example:

```ts
// a variable themes and listeners read by its code - a key is stored encrypted
const global = await utility.hook["global/create"]({
    code: "club_opening_hours",
    name: "Opening hours",
    description: "Shown in the footer of the website",
    value: "Mon-Fri 9:00-18:00",
    localize: true,
    created_by: EXTENSION
});
// → { uuid: "e8a1…", code: "club_opening_hours", value: "Mon-Fri 9:00-18:00", localize: true, encrypt: false, … }

// many in a row: without rebuilding the cache each time - they show once the variables are loaded again
for (const [code, value] of [["club_phone", "+49 30 1234567"], ["club_email", "info@example.org"]] as const) {
    await utility.hook["global/create"]({ code, value, name: code, created_by: EXTENSION }, { cache_rebuild: false });
}
// → nothing
```

<a id="global-delete"></a>

**`global/delete`** - records `global.delete`

```ts
utility.hook["global/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes an item of [Variables](resources.md#variables) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

Example:

```ts
await utility.hook["global/delete"](globalUuid);
// → nothing
```

<a id="global-update"></a>

**`global/update`** - records `global.update`

```ts
utility.hook["global/update"](globalData: GlobalUpdate): Promise<Global>
```

Saves a variable found by its `uuid` as given and returns it.

- **Types:** [GlobalUpdate](types.md#globalupdate), [Global](types.md#global)
- **Throws:** `invalid global id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)
- **Note:** Pass the whole variable: `value`, `name` and `description` left out are emptied, `localize` and `encrypt` left out are off. With `encrypt` on, pass the plain `value` every time - it is encrypted again.

Example:

```ts
// the whole variable - of an encrypted one, the plain value every time
const global = utility.hook["cache/get-resource-by-key"]<Global>("global", "uuid", globalUuid);
const updated = await utility.hook["global/update"]({
    uuid: global.uuid,
    code: global.code,
    name: global.name,
    description: global.description,
    value: "Mon-Fri 9:00-20:00",
    localize: global.localize,
    encrypt: global.encrypt,
    updated_by: EXTENSION
});
// → { uuid: "e8a1…", code: "club_opening_hours", value: "Mon-Fri 9:00-20:00", … }
```

### Files

The fields, the API and the events of files are in [resources.md](resources.md#files).

<a id="file-file-create-directory"></a>

**`file/file/create-directory`**

```ts
utility.hook["file/file/create-directory"](fileData: FileInsert): Promise<File>
```

Creates the folder `name` in the folder `path` of the file browser and returns it.

- **Types:** [FileInsert](types.md#fileinsert), [File](types.md#file)
- **Throws:** `missing file directory property <property>` - `name`, `path` or `created_by` left out
- **Throws:** `invalid file name <name>` - empty, `.`, `..` or with `/` or `\`
- **Throws:** `the path <path> leaves the directory of file`
- **Note:** `fileData` needs `kind: "file"` and `type: "directory"` as well - the hook does not set them.

Example:

```ts
// a folder of the file browser of the backend - the folder /documents/2027 for the documents of a year
const { uuid: created_by } = utility.session.getIssuer();
const directory = await utility.hook["file/file/create-directory"]({
    name: "2027",
    path: "/documents",
    kind: "file",
    type: "directory",
    created_by
});
// → { uuid: "c8a2…", name: "2027", path: "/documents", kind: "file", type: "directory", published: true, … }
```

<a id="file-file-create-file"></a>

**`file/file/create-file`**

```ts
utility.hook["file/file/create-file"](buffer: Buffer, fileData: FileInsert): Promise<File>
```

Writes `buffer` as the file `<name>.<extension>` into the folder `path` of the file browser and returns the file with its size. For an image it adds thumbnails in every image size.

- **Types:** [FileInsert](types.md#fileinsert), [File](types.md#file)
- **Throws:** `missing file property <property>` - `name`, `path`, `created_by` or `extension` left out
- **Throws:** `invalid file name <name>`
- **Throws:** `invalid file extension <extension>` - other than 1 to 16 letters and digits
- **Throws:** `the path <path> leaves the directory of file`
- **Note:** `fileData` needs `kind: "file"` and `type: "file"` as well - the hook does not set them.

Example:

```ts
// a pdf an extension made, stored in the file browser as /documents/2027/invoice-1042.pdf
const { uuid: created_by } = utility.session.getIssuer();
const file = await utility.hook["file/file/create-file"](pdf, {
    name: "invoice-1042",
    extension: "pdf",
    display_name: "Invoice 1042",
    path: "/documents/2027",
    kind: "file",
    type: "file",
    created_by
});
// → { uuid: "4f19…", name: "invoice-1042", extension: "pdf", path: "/documents/2027", size: 48213, … }
```

<a id="file-media-create-directory"></a>

**`file/media/create-directory`**

```ts
utility.hook["file/media/create-directory"](fileData: DirectoryMedia): Promise<File>
```

Creates the folder `name` in the custom media of the item `resource_uuid` of `resource` and returns it. `path` is the folder below the custom media of the item, `/` for its top.

- **Types:** [DirectoryMedia](types.md#directorymedia), [File](types.md#file)
- **Throws:** `missing file path`
- **Throws:** `missing media resource`
- **Throws:** `missing media resource uuid`
- **Throws:** `missing file name`
- **Throws:** `invalid file name <name>`

Example:

```ts
// a folder in the custom media of an item of the custom resource event, for the photos of the evening
const { uuid: created_by } = utility.session.getIssuer();
const directory = await utility.hook["file/media/create-directory"]({
    name: "photos",
    path: "/",
    resource: "event",
    resource_uuid: eventUuid,
    created_by
});
// → { uuid: "0b7d…", name: "photos", path: "/event/<uuid>/custom", kind: "media", type: "directory", … }
```

<a id="file-media-create-file"></a>

**`file/media/create-file`** - records `<resource>.media.create`

```ts
utility.hook["file/media/create-file"](
    buffer: Buffer,
    mediaData: FileMedia,
    options?: {
        skip_type_check?: boolean;
        rebuild_cache?: boolean;
        source?: string;
        event?: EventOption;
    }
): Promise<void>
```

Stores `buffer` as a media of the type `type` of the item `uuid` of `resource`. `avatar` and `cover` are stored in every image size as webp and png; `custom` is stored as uploaded under `name`, or in the sizes with `resize`; `favicon` and `banner` are the ones of the website and belong to no item (see [content.md](content.md#media)).

- **Types:** [FileMedia](types.md#filemedia), [EventOption](types.md#eventoption)
- **Throws:** `media type <type> is invalid` - not `avatar`, `cover`, `custom`, `favicon` or `banner`
- **Throws:** `an item can not have a media of the type <type> - …` - `favicon` or `banner` along with an item, or a field of files with one of these ids or `custom`
- **Throws:** `no file name provided` - a `custom` media without `name` and without `resize`
- **Throws:** `invalid file name <name>`, `invalid file extension <extension>`
- **Note:** The item is `mediaData.uuid`, not `resource_uuid`.
- **Note:** A media with the same name replaces the stored one; its files keep their uuids.
- **Note:** Records `<resource>.media.create`; `options.event: false` skips it. `options.source: "field"` stores the image of a `media` field, whose code is the `type`, without an event.
- **Note:** `options.skip_type_check` allows other types; `options.rebuild_cache: false` stores without refreshing what the website and the sessions see.

Example:

```ts
// the avatar of a member from an uploaded image - stored in every image size as webp and png. the item is `uuid`
const { uuid: created_by } = utility.session.getIssuer();
const image = fs.readFileSync(path.join(import.meta.dirname, "avatar.jpg"));
await utility.hook["file/media/create-file"](image, {
    type: "avatar",
    resource: "member",
    uuid: memberUuid,
    extension: "jpg",
    created_by
});
// a custom media - stored as uploaded under its name, in the folder photos of the event
await utility.hook["file/media/create-file"](image, {
    type: "custom",
    resource: "event",
    uuid: eventUuid,
    name: "stage",
    path: "/photos",
    extension: "jpg",
    created_by
});
// → nothing - file/media/get finds the media
```

<a id="file-media-delete-for-resource"></a>

**`file/media/delete-for-resource`** - records `<resource>.media.delete`

```ts
utility.hook["file/media/delete-for-resource"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    mediaIdentifier?: MediaType | null,
    options?: { event?: EventOption; cache_rebuild?: boolean }
)
```

Deletes the media of an item with all their sizes: of one type with `mediaIdentifier`, all of them without it.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [MediaType](types.md#mediatype), [EventOption](types.md#eventoption)
- **Note:** Records `<resource>.media.delete`; pass `options.event: false` when the item itself is being deleted. Nothing happens and nothing is recorded when the item has no media.
- **Note:** `options.cache_rebuild: false` skips refreshing what the website and the sessions see, for deletes in a row.

Example:

```ts
// the avatar of a member, with all its sizes - records member.media.delete
await utility.hook["file/media/delete-for-resource"]("member", memberUuid, "avatar");
// every media of an item an extension deletes itself - without an event of its own
await utility.hook["file/media/delete-for-resource"]("event", eventUuid, null, { event: false });
// → nothing
```

<a id="file-media-get"></a>

**`file/media/get`**

```ts
utility.hook["file/media/get"](
    fileArray?: File[] | null,
    options?: {
        type?: string;
        size?: string;
        format?: string;
        as?: "url" | "object" | "uuid" | "exists" | "base64" | "picture_element" | "source_element";
        output?: "array" | "first" | "index";
        at?: number;
        name?: string;
        path?: string;
        recursive?: boolean;
        filter?: string;
        media_breakpoint?: "width" | "height";
        context?: Record<string, any> | null;
        resource?: ResourceIdentifier;
        resource_uuid?: ResourceUUID;
    }
): File | File[] | string | boolean | null | null[]
```

Finds media and returns them like the `media` helper does (see [helpers.md](helpers.md#media-and-assets)). Called with the options alone, it reads the media of `options.context`, or of the item `options.resource_uuid` of `options.resource`; called with a list of files first, it picks from that list. It is synchronous.

- **Types:** [File](types.md#file), [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Returns:** Depending on `as` and `output`: a url (the default), the file with its `url`, its uuid, `true`, a base64 data url, or a `picture` or `source` element - a list when several files match. A `multi_media` field always gives a list.
- **Throws:** `no matching media found`
- **Throws:** `missing media options`
- **Throws:** `when no context object is provided, a resource must be defined` - neither `context` nor `resource` given; likewise for `resource_uuid`
- **Throws:** `can not determine context` - the item is not found
- **Throws:** `unsupported format <format> provided, valid formats are webp, png` - a format other than webp or png for a type other than `custom`
- **Note:** Unlike the helper, it throws when no media matches.

Example:

```ts
// the url of the avatar of a member in the size m as webp - picked from the media files of the member. it is
// synchronous and throws when no media matches
const uuid = (await utility.hook["file/media/get-for-resource"]("member", memberUuid, "avatar")) ?? [];
const file = uuid.map(item => utility.hook["cache/get-resource-by-key"]<File>("file", "uuid", item));
let url: unknown;
try {
    url = utility.hook["file/media/get"](file, {
        type: "avatar",
        size: "m",
        format: "webp",
        resource: "member",
        resource_uuid: memberUuid
    });
    // → "/media/member/<uuid>/avatar/avatar_m.webp"
} catch {
    // the member has no avatar
    url = null;
}
```

<a id="file-media-get-for-resource"></a>

**`file/media/get-for-resource`**

```ts
utility.hook["file/media/get-for-resource"](
    resource: ResourceIdentifier,
    resourceUuid?: ResourceUUID,
    mediaIdentifier?: MediaType | null
): Promise<File["uuid"][] | null>
```

Returns the uuids of the media files of an item: of one type with `mediaIdentifier`, of every type without it. Without `resourceUuid`, of every item of the resource.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [MediaType](types.md#mediatype), [File](types.md#file)
- **Returns:** A list of file uuids, or null when there are none.

Example:

```ts
// the uuids of the files of the cover of a post - every size and format
const cover = await utility.hook["file/media/get-for-resource"]("post", postUuid, "cover");
// → ["8e21…", "a0c4…", …] - or null when the post has no cover
// the files of every media of every item of the custom resource event
const all = await utility.hook["file/media/get-for-resource"]("event");
```

<a id="file-media-get-original"></a>

**`file/media/get-original`**

```ts
utility.hook["file/media/get-original"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    mediaIdentifier: MediaType
): Promise<{ name: string; extension: string; buffer: Buffer }[]>
```

Reads the originals of the media of one type of an item from disk, e.g. to copy them to another item. Only media stored in the image sizes have an original; a `custom` media stored as uploaded is not returned.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [MediaType](types.md#mediatype)
- **Returns:** A list of `{ name, extension, buffer }`, ordered by name; empty when there are none. A file missing on disk is left out.

Example:

```ts
// copies the avatar of one member to another: read the original, store it again as the avatar of the other
const { uuid: created_by } = utility.session.getIssuer();
const original = await utility.hook["file/media/get-original"]("member", memberUuid, "avatar");
// → [{ name: "avatar", extension: "jpg", buffer: <Buffer ff d8 …> }] - empty when there is none
for (const item of original) {
    await utility.hook["file/media/create-file"](item.buffer, {
        type: "avatar",
        resource: "member",
        uuid: "2c6e8f14-7a3b-4d59-b1e0-9f8d7c6b5a43",
        extension: item.extension,
        created_by
    });
}
```

<a id="file-shared-delete"></a>

**`file/shared/delete`**

```ts
utility.hook["file/shared/delete"](
    fileUuid: ResourceUUID,
    options?: { cache_rebuild?: boolean }
): Promise<void>
```

Deletes a file, a folder or a media file from disk and from hubsome: an original with its sizes, a folder with everything in it, a file with its thumbnails.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `file with uuid <uuid> not found`
- **Note:** `options.cache_rebuild: false` skips refreshing what the website and the sessions see, for deletes in a row.

Example:

```ts
// a file of the file browser - a folder goes with everything in it
await utility.hook["file/shared/delete"](fileUuid);
// many in a row: refresh what the website and the sessions see only with the last one
const old = ["6a2f0c1e-9b8d-4e7a-a3c5-1f0e9d8c7b62", "d41e7b20-3c9a-4f86-b5d1-0a2e4c6f8b93"];
for (const [index, uuid] of old.entries()) {
    await utility.hook["file/shared/delete"](uuid, { cache_rebuild: index === old.length - 1 });
}
// → nothing
```

<a id="file-shared-get-recurring"></a>

**`file/shared/get-recurring`**

```ts
utility.hook["file/shared/get-recurring"](fileUuid: ResourceUUID): Promise<ResourceUUID[]>
```

Returns the uuids of every file and directory below the directory `fileUuid`, at every depth. For a file it returns an empty list.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Returns:** The uuids, the nearest first.
- **Throws:** `no file found with uuid <uuid>`

Example:

```ts
// every file and folder below a folder, on every level - a file holds nothing
const recurring = await utility.hook["file/shared/get-recurring"](fileUuid);
// → ["3f2c…", "9a1e…", …]
```

<a id="file-shared-move"></a>

**`file/shared/move`**

```ts
utility.hook["file/shared/move"](fileData: File, target: File | string): Promise<File>
```

Moves a file into the folder `target` - a folder or its path, e.g. `/documents/2024` - on disk and in hubsome, and returns the moved file. A path that does not exist is created on disk, but not as a folder of the file browser.

- **Types:** [File](types.md#file)
- **Throws:** `can not find file with uuid <uuid>`
- **Note:** Moves files only, not folders.

Example:

```ts
// a file into the folder /documents/archive - a folder, or its path. files only, not folders
const file = utility.hook["cache/get-resource-by-key"]<File>("file", "uuid", fileUuid);
const moved = await utility.hook["file/shared/move"](file, "/documents/archive");
// → { uuid: "4f19…", name: "invoice-1042", path: "/documents/archive", … } - the same uuid
```

<a id="file-shared-replace"></a>

**`file/shared/replace`**

```ts
utility.hook["file/shared/replace"](buffer: Buffer, fileData: FileReplace): Promise<File>
```

Replaces the content of a stored file with `buffer`, keeping its uuid, and returns the file. A media file is stored again like an upload of its type, with its sizes.

- **Types:** [FileReplace](types.md#filereplace), [File](types.md#file)
- **Throws:** `file with uuid <uuid> not found`
- **Throws:** `missing file extension`
- **Note:** `fileData` carries `kind`, `path`, `name` and `extension` of the stored file and `updated_by`.

Example:

```ts
// a new version of a stored pdf - its uuid, and so every link to it, stays
const { uuid: updated_by } = utility.session.getIssuer();
const file = utility.hook["cache/get-resource-by-key"]<File>("file", "uuid", fileUuid);
const replaced = await utility.hook["file/shared/replace"](pdf, {
    uuid: file.uuid,
    kind: file.kind,
    path: file.path,
    name: file.name,
    extension: "pdf",
    updated_by
});
// → { uuid: "4f19…", name: "invoice-1042", extension: "pdf", size: 51377, … }
```

<a id="file-shared-update"></a>

**`file/shared/update`**

```ts
utility.hook["file/shared/update"](fileData: FileUpdate): Promise<File>
```

Saves the name, display name, description, `published`, tags and policies of a file or folder found by its `uuid` and returns it. A new `name` renames it on disk.

- **Types:** [FileUpdate](types.md#fileupdate), [File](types.md#file)
- **Throws:** `file with uuid <uuid> not found`
- **Throws:** `invalid file name <name>`
- **Note:** Pass the whole file: `display_name`, `description` and `config` left out are emptied, `published` left out becomes true, and `tag` and `policy` left out remove all of them.

Example:

```ts
// renames a file and tags it - the whole file: a description, tags or policies left out are removed
const { uuid: updated_by } = utility.session.getIssuer();
const file = utility.hook["cache/get-resource-by-key"]<File>("file", "uuid", fileUuid);
const updated = await utility.hook["file/shared/update"]({
    uuid: file.uuid,
    name: "invoice-1042-paid",
    display_name: "Invoice 1042 (paid)",
    description: file.description,
    config: file.config,
    published: false,
    tag: [tagUuid],
    policy: null,
    updated_by
});
// → { uuid: "4f19…", name: "invoice-1042-paid", display_name: "Invoice 1042 (paid)", published: false, … }
```

<a id="file-table-create"></a>

**`file/table/create`**

```ts
utility.hook["file/table/create"](
    column: TableColumnDefinition[],
    row: TableRowDefinition[],
    options?: { format?: "xlsx" | "csv"; sheet_name?: string }
): Promise<Buffer>
```

Builds a spreadsheet from `column` (each with the `id` and the header `name` of a column) and `row` (objects keyed by the column ids) and returns the file: xlsx by default, csv with `options.format: "csv"`. The sheet is named `main` unless `options.sheet_name` says otherwise.

- **Types:** [TableColumnDefinition](types.md#tablecolumndefinition), [TableRowDefinition](types.md#tablerowdefinition)
- **Returns:** The file as a buffer.
- **Throws:** `missing column data`
- **Throws:** `column data must be of type array`
- **Throws:** `row data must be of type array`

Example:

```ts
// the guests of an event as a spreadsheet, stored in the file browser
const { uuid: created_by } = utility.session.getIssuer();
const table = await utility.hook["file/table/create"](
    [
        { id: "name", name: "Name" },
        { id: "email", name: "Email" },
        { id: "seats", name: "Seats" }
    ],
    [
        { name: "Ada Lovelace", email: "ada@example.com", seats: 2 },
        { name: "Alan Turing", email: "alan@example.com", seats: 1 }
    ],
    { format: "xlsx", sheet_name: "Guests" }
);
// → <Buffer 50 4b 03 04 …> - csv with `format: "csv"`
await utility.hook["file/file/create-file"](table, {
    name: "guests-summer-party",
    extension: "xlsx",
    path: "/documents",
    kind: "file",
    type: "file",
    created_by
});
```

<a id="file-table-read"></a>

**`file/table/read`**

```ts
utility.hook["file/table/read"](fileBuffer: Buffer, fileType: "xlsx"): Promise<ExcelJS.Workbook>
```

Reads an xlsx file from `fileBuffer` and returns it as a workbook of the library ExcelJS, to read its sheets and cells.

Example:

```ts
// the rows of the first sheet of an uploaded xlsx - a workbook of ExcelJS
const workbook = await utility.hook["file/table/read"](xlsx, "xlsx");
const row: unknown[][] = [];
workbook.worksheets[0]?.eachRow(item => {
    row.push((item.values as unknown[]).slice(1));
});
// → [["Name", "Email", "Seats"], ["Ada Lovelace", "ada@example.com", 2], …]
```

<a id="file-theme-create"></a>

**`file/theme/create`**

```ts
utility.hook["file/theme/create"](buffer: Buffer, createdBy?: ResourceUUID | null): Promise<Theme>
```

Installs a theme from the zip archive `buffer`: checks that it holds `config.json`, `views/` and `views/layouts/`, unpacks it into a folder named after the theme and adds it, inactive. Returns the theme.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Theme](types.md#theme)
- **Throws:** `theme is missing config.json`
- **Throws:** `no views directory found`
- **Throws:** `no layouts directory found`
- **Throws:** `error initializing the zip: <error>` - not a zip archive
- **Note:** Activating it is `theme/set-active`, see [themes.md](themes.md#loading-and-activation).

Example:

```ts
// installs a theme from its zip archive - with config.json, views/ and views/layouts/ - inactive
const { uuid: created_by } = utility.session.getIssuer();
const theme = await utility.hook["file/theme/create"](zip, created_by);
// → { uuid: "f2d9…", name: "aurora", version: "1.0.0", active: false, file: { path_absolute: "/…/aurora", … }, … }
// activating it is theme/set-active
```

### Templates

The fields, the API and the events of templates are in [resources.md](resources.md#templates).

<a id="template-create"></a>

**`template/create`** - records `template.create`

```ts
utility.hook["template/create"](templateData: TemplateInsert): Promise<Template>
```

Creates a template and returns it. A `partial` is registered with the website under its `code` right away.

- **Types:** [TemplateInsert](types.md#templateinsert), [Template](types.md#template)
- **Throws:** `invalid template id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)

Example:

```ts
// a partial the views of the theme include with {{> event_card}} - registered with the website right away.
// its code may not hold `-`, `@` or a space
const template = await utility.hook["template/create"]({
    type: "partial",
    kind: "site",
    code: "event_card",
    name: "Event card",
    content: [
        { type: "html", data: "<article class=\"event-card\"><h3>{{title}}</h3><time>{{starts_at}}</time></article>" },
        { type: "css", data: ".event-card { padding: 1rem; border-radius: .5rem; }" }
    ],
    created_by: EXTENSION
});
// → { uuid: "41fd…", type: "partial", kind: "site", code: "event_card", html: "<article class=\"event-card\">…",
//     css: ".event-card { … }", … }
```

<a id="template-delete"></a>

**`template/delete`**

```ts
utility.hook["template/delete"](templateUuid: ResourceUUID): Promise<void>
```

Deletes a template by its uuid. A `partial` is no longer available to the website.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Throws:** `can not find template with uuid <uuid>`
- **Throws:** `not allowed to delete default template` - a template hubsome ships

Example:

```ts
// a template hubsome ships can not be deleted - a partial is no longer available to the website
await utility.hook["template/delete"](templateUuid);
// → nothing
```

<a id="template-initialize"></a>

**`template/initialize`**

```ts
utility.hook["template/initialize"](
    templateData: TemplateInsert & { parent?: ResourceUUID[] | null; updated_by?: ResourceUUID },
    options?: { file?: { html?: string; css?: string; js?: string; watch?: boolean } }
): Promise<Template | void>
```

Creates the template, or updates the one with this `uuid` or else this `code` when something differs - for the templates an extension brings. An existing template keeps what is not given; a new one without `name` takes the name of the default template of its code.

- **Types:** [TemplateInsert](types.md#templateinsert), [ResourceUUID](types.md#resourceuuid), [Template](types.md#template)
- **Returns:** The template, or nothing when nothing changed.
- **Throws:** `template is missing uuid or code as identifier`
- **Throws:** `invalid template type <type>` - not `view`, `layout` or `partial`
- **Throws:** `invalid template kind <kind>` - not `document`, `email` or `site`
- **Throws:** `template <code> is missing name`
- **Throws:** the errors of `code`, see `template/create`
- **Note:** `options.file` reads the content from an html, a css and a js file, which replace the content of the template. With `watch`, every change of a file is written to the template again as long as hubsome runs.

Example:

```ts
// the email an extension sends, in its init: created on the first boot, brought up to date when its files
// changed - found again by its code
const template = await utility.hook["template/initialize"](
    {
        type: "view",
        kind: "email",
        code: "event_reminder",
        name: "Event: reminder",
        inline_css: true,
        created_by: EXTENSION,
        updated_by: EXTENSION
    },
    {
        file: {
            html: path.join(import.meta.dirname, "templates", "event-reminder", "index.hbs"),
            css: path.join(import.meta.dirname, "templates", "event-reminder", "index.css")
        }
    }
);
// → the template - nothing when it existed and nothing changed
```

<a id="template-update"></a>

**`template/update`**

```ts
utility.hook["template/update"](templateData: TemplateUpdate): Promise<Template>
```

Saves a template found by its `uuid` as given and returns it. A `partial` is registered with the website again.

- **Types:** [TemplateUpdate](types.md#templateupdate), [Template](types.md#template)
- **Throws:** `template with uuid <uuid> not found in database`
- **Throws:** the errors of `code`, see `template/create`
- **Note:** Pass the whole template: `content` and `inline_css` left out are emptied, and `parent` left out removes it.

Example:

```ts
// change the content of a template - the whole template is passed: content, inline_css and parent left out are
// emptied
const template = utility.hook["cache/get-resource-by-key"]<Template>("template", "uuid", templateUuid);
const updated = await utility.hook["template/update"]({
    uuid: template.uuid,
    type: template.type,
    kind: template.kind,
    code: template.code,
    name: template.name,
    content: [{ type: "html", data: "<article class=\"event-card\"><h3>{{title}}</h3><p>{{seats}} seats</p></article>" }],
    inline_css: template.inline_css,
    default: template.default,
    updated_by: EXTENSION
});
// → { uuid: "41fd…", code: "event_card", html: "<article class=\"event-card\">…<p>{{seats}} seats</p></article>", … }
```

<a id="template-validate"></a>

**`template/validate`**

```ts
utility.hook["template/validate"](templateData: Template): Promise<void>
```

Checks a template before it is saved. Only the template `signin` is checked: its `html` must render the signin token, else the mail would carry no link. Every other template passes.

- **Types:** [Template](types.md#template)
- **Throws:** `template has no content`
- **Throws:** `signin token not part of rendered template`

Example:

```ts
// before the mail of the signin is changed: its html has to render the signin token, else it carries no link
const template = utility.hook["cache/get-resource-by-key"]<Template>("template", "code", "signin");
const html = "<p>Hello,</p><p><a href=\"{{signin.url}}\">Sign in</a></p>";
// throws "signin token not part of rendered template" when the link is missing - then do not save it
await utility.hook["template/validate"]({ ...template, html });
// → nothing when the template is fine
```

### Fields

The fields, the API and the events of fields are in [resources.md](resources.md#fields).

<a id="field-create"></a>

**`field/create`** - records `field.create`

```ts
utility.hook["field/create"](
    fieldData: FieldInsert,
    options?: { skip_cache?: boolean; identifier_unchecked?: boolean }
): Promise<Field>
```

Adds a field to the resource `fieldData.resource`: stores the field and adds its column to every item of the resource. Returns the field.

- **Types:** [FieldInsert](types.md#fieldinsert), [Field](types.md#field)
- **Throws:** `invalid field id <code>: …` - `code` breaks the rules of an ID or is taken within its resource, or is a property every item has, such as `uuid`, `code`, `config`, `data`, `created_at`, `updated_at` or `field`, see [IDs](content.md#ids)
- **Throws:** `a field of the type <type> can not have the id <code> - …` - a `media`, `multi_media` or `file` field named `favicon`, `banner` or `custom`
- **Note:** `options.skip_cache: true` leaves the items of the resource and the sessions as they are, for creating several fields in a row; the last call without it brings them up to date.
- **Note:** `options.identifier_unchecked: true` takes `code` as it is, without the rules of an ID - for a field restored from a backup, which was valid when it was saved.

Example:

```ts
// a custom field of the posts - every post gets the column, its value is set with post/update
const field = await utility.hook["field/create"]({
    resource: "post",
    type: "integer",
    code: "reading_time",
    name: "Reading time",
    description: "How long the post takes to read",
    suffix: "min",
    localize: false,
    required: false,
    position: 1,
    created_by: EXTENSION
});
// → { uuid: "9c3b…", resource: "post", type: "integer", code: "reading_time", name: "Reading time", suffix: "min", … }
```

<a id="field-delete"></a>

**`field/delete`** - records `field.delete`

```ts
utility.hook["field/delete"](fieldUuid: ResourceUUID): Promise<void>
```

Deletes a field by its uuid along with its column and every value in it, and the translations of its values. For a `media` or `multi_media` field the images of every item are deleted as well.

- **Types:** [ResourceUUID](types.md#resourceuuid)

Example:

```ts
// with its column and every value in it - of a media field, the images of every item as well
await utility.hook["field/delete"](fieldUuid);
// → nothing
```

<a id="field-initialize"></a>

**`field/initialize`**

```ts
utility.hook["field/initialize"](fieldData: FieldInsert): Promise<Field | void>
```

Creates the field unless its resource already has a field with this `code` - for the fields an extension brings. A field that exists is not changed.

- **Types:** [FieldInsert](types.md#fieldinsert), [Field](types.md#field)
- **Returns:** The new field, or nothing when the field existed.

Example:

```ts
// a field an extension brings, in its init: created unless the resource has a field with this code - an
// existing field is not changed
const field = await utility.hook["field/initialize"]({
    resource: "event",
    type: "multi_media",
    code: "gallery",
    name: "Gallery",
    description: "The photos of the event",
    localize: false,
    unique: false,
    required: false,
    created_by: EXTENSION
} as Field);
// → the field - nothing when it existed
```

<a id="field-multi-media-create"></a>

**`field/multi-media/create`**

```ts
utility.hook["field/multi-media/create"](
    buffer: Buffer,
    mediaData: {
        resource: ResourceIdentifier;
        resource_uuid: ResourceUUID;
        code: string;
        extension: string;
        created_by: ResourceUUID;
    },
    options?: { rebuild_cache?: boolean; event?: EventOption }
): Promise<MultiMediaItem["name"]>
```

Adds an image to the `multi_media` field `code` of the item `resource_uuid` of `resource`, next to its other images. The image is stored in every image size, as webp and png (see [content.md](content.md#media)).

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [EventOption](types.md#eventoption), [MultiMediaItem](types.md#multimediaitem)
- **Returns:** The name of the new image - `field/multi-media/delete` takes it.
- **Throws:** `field <code> of resource <resource> not found`
- **Throws:** `field <code> of resource <resource> is no multi_media field`
- **Throws:** `a field of the type multi_media can not have the id <code> - …` - a field from before that is named `favicon`, `banner` or `custom`
- **Throws:** `<resource> with uuid <uuid> not found` - no such item
- **Note:** Records `<resource>.media.create` only when `options.event` is given.
- **Note:** `options.rebuild_cache: false` saves the image without refreshing what the website and the sessions see, for uploads in a row.

Example:

```ts
// a photo for the gallery of an event (the field of field/initialize) - stored in every image size
const buffer = await fs.readFile(path.join(import.meta.dirname, "upload", "party.jpg"));
const name = await utility.hook["field/multi-media/create"](
    buffer,
    {
        resource: "event",
        resource_uuid: eventUuid,
        code: "gallery",
        extension: "jpg",
        created_by: EXTENSION
    },
    { event: { created_by: EXTENSION } }
);
// → "1783090800000-4f9c2a1b" - the name field/multi-media/delete takes
```

<a id="field-multi-media-delete"></a>

**`field/multi-media/delete`**

```ts
utility.hook["field/multi-media/delete"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    code: string,
    name: string
): Promise<void>
```

Removes one image of a `multi_media` field of an item, with all its sizes, by the `name` `field/multi-media/create` returned.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Throws:** `invalid image name <name>`
- **Throws:** `image <name> not found`
- **Throws:** `field <code> of resource <resource> not found`
- **Throws:** `field <code> of resource <resource> is no multi_media field`

Example:

```ts
// one photo of the gallery, with all its sizes - by the name field/multi-media/create returned
await utility.hook["field/multi-media/delete"]("event", eventUuid, "gallery", name);
// → nothing
```

<a id="field-multi-media-get"></a>

**`field/multi-media/get`**

```ts
utility.hook["field/multi-media/get"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    code: string
): MultiMediaItem[]
```

Returns the images of the `multi_media` field `code` of an item, in the order they were added. It is synchronous.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [MultiMediaItem](types.md#multimediaitem)
- **Returns:** A list of `MultiMediaItem`: `uuid` of the original, `name`, `url` of the full size webp, `size` with the url of each image size (e.g. `s`, `m`, `l`) and `created_at`. Empty when there are none.

Example:

```ts
// the photos of the gallery of an event, in the order they were added - synchronous
const image = utility.hook["field/multi-media/get"]("event", eventUuid, "gallery");
const thumbnail = image.map(item => item.size["s"] ?? item.url);
// → [{ uuid: "d1a7…", name: "1783090800000-4f9c2a1b", url: "https://…/party.webp",
//      size: { s: "https://…", m: "https://…", l: "https://…" }, created_at: "2027-07-04T09:12:00.000Z" }]
```

<a id="field-update"></a>

**`field/update`** - records `field.update`

```ts
utility.hook["field/update"](fieldData: FieldUpdate): Promise<Field>
```

Saves a field found by its `uuid` as given and returns it. `uuid`, `resource`, `type`, `code` and `name` are required.

- **Types:** [FieldUpdate](types.md#fieldupdate), [Field](types.md#field)
- **Throws:** `can not find field with uuid <uuid>`
- **Throws:** `the type of the field <code> can not change from <type> to <type> - create a new field instead` - a change from or to `editor` or `json`, or from or to `date` with a column that does not hold it
- **Throws:** `the field <code> can not move from <resource> to <resource> - create a new field instead`
- **Throws:** `the id of the field <code> can not change to <code> - <resource> has a column of this name already`
- **Throws:** `the id of the field <code> can not change - the member access rules of the extension <extension> name it`
- **Throws:** the errors of `field/create` for `code`
- **Note:** Pass the whole field: the texts left out are emptied and `localize`, `unique` and `required` left out are off. A `position` left out stays as it is.
- **Note:** A new `code` renames the column with its values and takes along what is kept under it: relations, files, translations, versions, the `identifier` of the resource and the member access rules of the admin. Views and extensions that use the old code have to be adjusted.

Example:

```ts
// rename a field and make it required - the whole field is passed. its type can not change from or to editor
// or json
const field = utility.hook["cache/get-resource-by-key"]<Field>("field", "uuid", fieldUuid);
const updated = await utility.hook["field/update"]({
    uuid: field.uuid,
    resource: field.resource,
    type: field.type,
    code: field.code,
    name: "Minutes to read",
    description: field.description,
    prefix: field.prefix,
    suffix: field.suffix,
    source_resource: field.source_resource,
    source_option: field.source_option,
    localize: field.localize,
    unique: field.unique,
    required: true,
    updated_by: EXTENSION
});
// → { uuid: "9c3b…", code: "reading_time", name: "Minutes to read", required: true, … }
```

### Custom resources

The fields, the API and the events of custom resources are in [resources.md](resources.md#custom-resources).

<a id="resource-create"></a>

**`resource/create`** - records `resource.create`

```ts
utility.hook["resource/create"](resourceData: ResourceInsert): Promise<Resource>
```

Creates a custom resource: its table with the properties of its `template` (`shared` or `member`) and the fields of `field`. Returns the resource.

- **Types:** [ResourceInsert](types.md#resourceinsert), [Resource](types.md#resource)
- **Throws:** `invalid resource id <code>: …` - `code` breaks the rules of an ID (lowercase letters, digits, `_` and `-`, starting with a letter, up to 50), see [IDs](content.md#ids)
- **Throws:** `invalid resource template <template>; ...`
- **Throws:** `a resource can not be name <code> as /api/<code> is a reserved api path`
- **Throws:** `invalid navigation group <group>; ...` - `backend_component_type` other than `content`, `profile` or `sales`
- **Note:** `revision` keeps the changes of the items as versions, on the template `shared` only - see [content.md](content.md#versions).
- **Note:** Every existing API key gets the new resource switched on with create, read, update and delete; the global permissions of the key still apply, see [api.md](api.md#setting-up-a-key).

Example:

```ts
// a custom resource and its table, at once with its fields - an extension that brings one uses
// resource/initialize instead, which may run on every boot
const resource = await utility.hook["resource/create"]({
    code: "venue",
    name: "Venues",
    description: "The places the events take place at",
    template: "shared",
    identifier: "name",
    backend_component_type: "content",
    field: [
        { resource: "venue", code: "name", name: "Name", type: "text", required: true, position: 1 },
        { resource: "venue", code: "address", name: "Address", type: "text", position: 2 },
        { resource: "venue", code: "capacity", name: "Capacity", type: "integer", position: 3 }
    ]
});
// → { uuid: "93ab…", code: "venue", name: "Venues", template: "shared", field: [{ code: "name", … }, …], … }
// every api key gets create, read, update and delete on /api/venue
```

<a id="resource-delete"></a>

**`resource/delete`** - records `resource.delete`

```ts
utility.hook["resource/delete"](resourceUuid: ResourceUUID): Promise<void>
```

Deletes a custom resource by its uuid with its table - every item in it - its fields and the media of its items.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `resource with uuid <uuid> not found`

Example:

```ts
// a custom resource with its table: every item, its fields and the media of its items are gone
await utility.hook["resource/delete"](resourceUuid);
// → nothing
```

<a id="resource-initialize"></a>

**`resource/initialize`**

```ts
utility.hook["resource/initialize"](
    resourceData: Omit<ResourceInsert, "field"> & {
        field?: Omit<FieldInsert, "resource" | "created_by">[];
    }
): Promise<Resource>
```

Creates the custom resource an extension brings, or brings an existing one up to date: a changed definition is saved, missing fields are created and the `on_delete` of relation fields is applied. An existing table keeps its items.

- **Types:** [ResourceInsert](types.md#resourceinsert), [FieldInsert](types.md#fieldinsert), [Resource](types.md#resource)
- **Returns:** The resource.
- **Throws:** `missing resource template`
- **Throws:** the errors of the code and the template, see `resource/create`
- **Throws:** `invalid on_delete <value> of the field <resource>.<code>` - other than `cascade`, `nullify`, `restrict` or null
- **Throws:** `the member access of <code> can only be declared by an extension, through its utility`
- **Note:** Fields are only added: a field that exists is not changed and one left out is not deleted.
- **Note:** `member_access_extension` is taken from an extension only, see [extensions.md](extensions.md#member-access).
- **Note:** Unlike `resource/create`, it does not switch the resource on for the API keys.

Example:

```ts
// a custom resource of an extension, in its init: created on the first boot, a field added later is created
// on the next one - the items of the resource are kept
const resource = await utility.hook["resource/initialize"]({
    code: "event",
    name: "Events",
    description: "The events of the club, shown on the page events",
    template: "shared",
    field: [
        { code: "title", name: "Title", type: "text", required: true, localize: true, position: 1 },
        { code: "starts_at", name: "Starts at", type: "date", required: true, position: 2 },
        { code: "description", name: "Description", type: "editor", localize: true, position: 3 },
        { code: "seats", name: "Seats", type: "integer", position: 4 }
    ]
});
// → { uuid: "e41b…", code: "event", name: "Events", template: "shared", field: [{ code: "title", type: "text", … }, …], … }
```

<a id="resource-update"></a>

**`resource/update`** - records `resource.update`

```ts
utility.hook["resource/update"](resourceData: ResourceUpdate): Promise<Resource>
```

Saves a custom resource found by its `uuid` as given and returns it. A new `code` renames its table and takes along everything kept under the code (fields, relations, media, translations, versions, member access rules, permissions of API keys, webhooks, accounts) - the address in the backend and the path of the API change with it.

- **Types:** [ResourceUpdate](types.md#resourceupdate), [Resource](types.md#resource)
- **Throws:** `resource with uuid <uuid> not found`
- **Throws:** `invalid resource id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)
- **Throws:** `a resource can not be name <code> as /api/<code> is a reserved api path`
- **Note:** Pass the whole definition: `description`, `identifier` and `backend_component_type` left out are emptied, `backend_component_hidden` is off; `revision` left out stays as it is. A new `template` is stored, but the properties of the items stay as they are.

Example:

```ts
// renames the custom resource venue to location - its table, fields and media move along, /api/venue becomes
// /api/location. the whole definition: what is left out is emptied
const { uuid: updated_by } = utility.session.getIssuer();
const resource = await utility.hook["resource/update"]({
    uuid: resourceUuid,
    code: "location",
    name: "Locations",
    description: "The places the events take place at",
    template: "shared",
    identifier: "name",
    backend_component_hidden: false,
    backend_component_type: "content",
    updated_by
});
// → { uuid: "93ab…", code: "location", name: "Locations", template: "shared", field: [ … ], … }
```

### Items of a custom resource

The fields, the API and the events of items of a custom resource are in [resources.md](resources.md#items-of-a-custom-resource).

<a id="shared-create"></a>

**`shared/create`** - records `<code>.create`

```ts
utility.hook["shared/create"]<T extends SharedTemplateInsert, K extends SharedTemplate>(
    sharedData: SharedTemplateInsert,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<SharedTemplate>
```

Creates an item of the custom resource `resourceCode` with the values of its fields - given as `field: [{ code, value }]` or as properties named by the field codes - and returns it. A `slug` is checked like the one of a page.

- **Types:** [SharedTemplateInsert](types.md#sharedtemplateinsert), [ResourceIdentifier](types.md#resourceidentifier), [EventHookOptions](types.md#eventhookoptions), [SharedTemplate](types.md#sharedtemplate)
- **Returns:** The item as the cache holds it: its columns, the value of every field as a property named by its code, and `field` with the fields of the resource.
- **Throws:** the errors of the slug, see `page/create`
- **Throws:** `field "<name>" (<code>) is required and must have a value`
- **Throws:** `not_signed_in`, `no_rule`, `not_creatable`, `not_allowed`, `field_not_writable`, `reference_not_visible` - refused by the member access rules
- **Note:** Records `<code>.create`; `options.event: false` skips it.
- **Note:** In a listener of an extension that enforces member access, the rules of the member decide; `options.as: "system"` writes as the system, see [extensions.md](extensions.md#member-access).

Example:

```ts
// an item of the custom resource event (see resource/initialize) - the values of its fields by their code
const event = await utility.hook["shared/create"](
    {
        slug: "summer-party",
        published: true,
        title: "Summer party",
        starts_at: "2027-07-03T18:00:00.000Z",
        seats: 120
    },
    "event"
);
// → { uuid: "77c2…", slug: "summer-party", published: true, title: "Summer party", starts_at: …, seats: 120,
//     field: [ … ], _resource: "shared", … }
```

<a id="shared-delete"></a>

**`shared/delete`** - records `<code>.delete`

```ts
utility.hook["shared/delete"](
    uuid: ResourceUUID,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<void>
```

Deletes an item of `resourceCode` by its uuid along with its media. The relation fields that point at it with `on_delete` delete their items as well, are emptied, or refuse the delete.

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier), [EventHookOptions](types.md#eventhookoptions)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Throws:** `shared with uuid <uuid> not found`
- **Throws:** `not_found`, `not_deletable` and the other refusals of the member access rules, see `shared/create`
- **Note:** Records `<code>.delete`; `options.event: false` skips it. Member access as with `shared/create`.

Example:

```ts
// an item of the custom resource event with its media - records event.delete. a relation field with
// `on_delete: restrict` that points at it refuses with in_use
try {
    await utility.hook["shared/delete"](eventUuid, "event");
} catch (error) {
    if (error === "in_use") {
        // e.g. a booking still points at the event
    }
}
// → nothing
```

<a id="shared-initialize"></a>

**`shared/initialize`** - records `<code>.create`, `<code>.update`

```ts
utility.hook["shared/initialize"]<T extends Record<string,any>>(
    sharedData: SharedTemplateInsert | SharedTemplateUpdate,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<SharedTemplate | void>
```

Creates an item of `resourceCode`, or updates the one with this `uuid` or else this `slug` - for the items an extension or a theme brings. An existing item keeps what is not given.

- **Types:** [SharedTemplateInsert](types.md#sharedtemplateinsert), [SharedTemplateUpdate](types.md#sharedtemplateupdate), [ResourceIdentifier](types.md#resourceidentifier), [EventHookOptions](types.md#eventhookoptions), [SharedTemplate](types.md#sharedtemplate)
- **Returns:** The item, or nothing when it was left as it is.
- **Throws:** `field "<name>" (<code>) is required and must have a value`
- **Note:** When values of fields are given and none differs from the stored ones, nothing is written - not even a changed `slug` or `published`.
- **Note:** Records `<code>.create` or `<code>.update`; `options.event: false` skips it. The member access rules are not applied.

Example:

```ts
// an item an extension brings, in its init: created on the first boot, found again by its uuid on every other
// one - what an admin changed and the hook is not given stays
const event = await utility.hook["shared/initialize"](
    {
        uuid: "5d0c2a7e-8f41-4b39-9e6a-1c3b5d7f9a20",
        slug: "opening",
        published: true,
        title: "Opening",
        starts_at: "2027-05-01T17:00:00.000Z"
    },
    "event",
    { event: false }
);
// → the item - nothing when the values of its fields are the stored ones
```

<a id="shared-patch"></a>

**`shared/patch`**

```ts
utility.hook["shared/patch"](
    uuid: ResourceUUID,
    resourceCode: ResourceIdentifier,
    patch: Record<string, unknown>,
    options?: EventHookOptions & { updated_by?: ResourceUUID | null }
): Promise<SharedTemplate>
```

Changes only the values given in `patch` of an item - of a custom resource, of members or of a resource of hubsome with an update hook. Everything else is taken over from the stored item, and fields left out are not touched.

- **Partial:** Changes only what is given - a property left out keeps its value. Unlike the update hooks, which write the whole item, the item need not be read first.
- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier), [EventHookOptions](types.md#eventhookoptions), [SharedTemplate](types.md#sharedtemplate)
- **Returns:** The item.
- **Throws:** `not_found` - no item with this uuid
- **Throws:** `not_patchable` - the resource has no update hook
- **Throws:** the errors of the update hook of the resource and of the member access rules
- **Note:** It runs the update hook of the resource, so its checks and its event apply. `options.updated_by` names who changed it.

Example:

```ts
// changes single values of an item - the rest is taken over from the stored one, unlike shared/update
const { uuid: updated_by } = utility.session.getIssuer();
const event = await utility.hook["shared/patch"](eventUuid, "event", { seats: 80, published: false }, { updated_by });
// → { uuid: "77c2…", slug: "summer-party", published: false, title: "Summer party", seats: 80, … }
```

<a id="shared-update"></a>

**`shared/update`** - records `<code>.update`

```ts
utility.hook["shared/update"](
    sharedData: SharedTemplateUpdate,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<SharedTemplate>
```

Saves an item of `resourceCode` found by its `uuid` and returns it. The values of the fields given are written; fields left out stay as they are - so do `slug`, `page_uuid`, `sitemap_exclude` and `published` (`active`), while `null` empties them.

- **Types:** [SharedTemplateUpdate](types.md#sharedtemplateupdate), [ResourceIdentifier](types.md#resourceidentifier), [EventHookOptions](types.md#eventhookoptions), [SharedTemplate](types.md#sharedtemplate)
- **Throws:** the errors of the slug, see `page/create`
- **Throws:** `field "<name>" (<code>) is required and must have a value`
- **Throws:** `not_found` and the other refusals of the member access rules, see `shared/create`
- **Note:** `slug`, `page_uuid` and `sitemap_exclude` left out are emptied and `published` left out becomes true - use `shared/patch` to change single values.
- **Note:** Records `<code>.update` with what changed, nothing when nothing changed; `options.event: false` skips it. Member access as with `shared/create`.

Example:

```ts
// saves an item of the custom resource event - slug, page_uuid and sitemap_exclude left out are emptied and
// published becomes true, the values of fields left out stay. shared/patch changes single values
const { uuid: updated_by } = utility.session.getIssuer();
const event = await utility.hook["shared/update"](
    {
        uuid: eventUuid,
        slug: "summer-party",
        page_uuid: null,
        sitemap_exclude: false,
        published: true,
        title: "Summer party 2027",
        seats: 150,
        updated_by
    },
    "event"
);
// → { uuid: "77c2…", slug: "summer-party", title: "Summer party 2027", seats: 150, … } - records event.update
```

<a id="shared-update-password"></a>

**`shared/update-password`**

```ts
utility.hook["shared/update-password"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    password: string | null,
    options?: { session_keep?: string | null }
): Promise<void>
```

Sets the password of an account - a member, a user or an item of a resource on the template `member` - or removes it with `null`, which removes its second factor as well. Every session of the account ends except `options.session_keep`, and the tokens of its apps and devices are revoked.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Throws:** `an empty password can not be set - pass null to remove it instead`
- **Throws:** `a password needs at least <n> characters` - shorter than `PASSWORD_LENGTH_MIN` (8 by default)

Example:

```ts
// a new password for the member of the session - every other session of the member ends, its app and device
// tokens are revoked. null removes the password and the second factor
const session = utility.session;
const { resource, uuid } = session.getIssuer();
await utility.hook["shared/update-password"](resource, uuid, password, { session_keep: session.id });
// → nothing - throws when the password is shorter than PASSWORD_LENGTH_MIN (8 by default)
```

<a id="shared-verify-password"></a>

**`shared/verify-password`**

```ts
utility.hook["shared/verify-password"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    password: string,
    sessionId?: string
): Promise<boolean>
```

Checks whether `password` is the current password of an account, e.g. before the account changes it. It signs nobody in. Every call counts as a try, like those of a signin.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Returns:** true when it matches; false when it does not or is empty.
- **Throws:** `too many attempts - try again later` (429) - more than 10 tries for the account, or 30 for the session `sessionId`, within 15 minutes

Example:

```ts
// the current password before a new one is set - every call counts as a try of a signin
const session = utility.session;
const { resource, uuid } = session.getIssuer();
const valid = await utility.hook["shared/verify-password"](resource, uuid, current, session.id);
// → true, or false - throws 429 after 10 tries of the account or 30 of the session within 15 minutes
if (valid) {
    await utility.hook["shared/update-password"](resource, uuid, password, { session_keep: session.id });
}
```

### Translations

The fields, the API and the events of translations are in [resources.md](resources.md#translations).

<a id="locale-initialize"></a>

**`locale/initialize`**

```ts
utility.hook["locale/initialize"](
    localeData: LocaleInitializeData | LocaleInitializeData[]
): Promise<void>
```

Sets the translations of terms, e.g. the ones an extension ships. Each entry names a `term` in the default language and its `translation` per language. Without `resource` and `resource_uuid` it is a term of the interface (the kind the `localize` helper looks up), with them a term of a field (`resource_property`) of an item.

- **Types:** [LocaleInitializeData](types.md#localeinitializedata)
- **Note:** A missing term is created. A translation that differs from the stored one is overwritten, `null` removes it. Translations into the default language or into a language that is not available are skipped, and so are entries without `term`.

Example:

```ts
// the terms of the interface an extension ships, in its init - the default language is the term itself
await utility.hook["locale/initialize"]([
    { term: "Book a seat", translation: { de: "Platz buchen", fr: "Réserver une place" } },
    { term: "Sold out", translation: { de: "Ausverkauft", fr: "Complet" } }
]);
// the title of an item of the custom resource event - a term of its field title
await utility.hook["locale/initialize"]({
    resource: "event",
    resource_uuid: eventUuid,
    resource_property: "title",
    term: "Summer party",
    translation: { de: "Sommerfest" }
});
// → nothing
```

<a id="locale-update"></a>

**`locale/update`**

```ts
utility.hook["locale/update"](localeData: LocaleUpdateData | LocaleUpdateData[]): Promise<void>
```

Sets the translation of one term (`uuid`) into the language `locale`; `value: null` removes it. Takes one change or a list of them.

- **Types:** [LocaleUpdateData](types.md#localeupdatedata)
- **Note:** The API does the same with `PATCH /api/locale/<uuid>`, see [resources.md](resources.md#translations).

Example:

```ts
// the translations of one term, by its uuid - null removes one
await utility.hook["locale/update"]([
    { uuid: termUuid, locale: "de", value: "Sommerfest" },
    { uuid: termUuid, locale: "fr", value: null }
]);
// → nothing
```

### Share links

The fields, the API and the events of share links are in [resources.md](resources.md#share-links).

<a id="share-create"></a>

**`share/create`** - records `<resource>.share.create`

```ts
utility.hook["share/create"](
    shareData: {
        resource: ResourceIdentifier;
        resource_uuid: ResourceUUID;
        created_by?: ResourceUUID | null;
        name?: string | null;
        message?: string | null;
        expires_at?: Date | null;
    },
    options?: EventHookOptions
): Promise<ShareLink>
```

Creates a [share link](members.md#share-links) to the item `resource_uuid` of `resource` and returns it. Without `name` it is named after the resource; without `expires_at` it never expires.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [EventHookOptions](types.md#eventhookoptions), [ShareLink](types.md#sharelink)
- **Returns:** The share with its `token` and its `url` (`/share?token=...`).
- **Note:** It does not check that the item exists.

Example:

```ts
// a link to an item of the custom resource event that expires in 7 days - it does not check that the item exists
const { uuid: created_by } = utility.session.getIssuer();
const share = await utility.hook["share/create"]({
    resource: "event",
    resource_uuid: eventUuid,
    name: "Summer party for the press",
    message: "The program as of today",
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    created_by
});
// → { uuid: "1e8b…", name: "Summer party for the press", resource: "event", token: "Xk3…",
//     url: "/share?token=Xk3…", expires_at: …, … }
```

<a id="share-delete"></a>

**`share/delete`** - records `<resource>.share.delete`

```ts
utility.hook["share/delete"](shareUuid: ResourceUUID, options?: EventHookOptions): Promise<void>
```

Deletes a share link by its uuid, with its token: the link stops working at once.

- **Types:** [ResourceUUID](types.md#resourceuuid), [EventHookOptions](types.md#eventhookoptions)
- **Throws:** `share with uuid <uuid> not found` - no share has this uuid
- **Note:** `options.event.created_by` names who revoked it.

Example:

```ts
// revokes a share link - it stops working at once
const { uuid } = utility.session.getIssuer();
await utility.hook["share/delete"](shareUuid, { event: { created_by: uuid } });
// → nothing
```

<a id="share-delete-by-resource"></a>

**`share/delete-by-resource`**

```ts
utility.hook["share/delete-by-resource"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    options?: EventHookOptions
): Promise<void>
```

Deletes every share link of an item, each through `share/delete`.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [EventHookOptions](types.md#eventhookoptions)
- **Note:** Deleting an item does not delete its share links: call this hook when an extension deletes an item it shared.

Example:

```ts
// an extension deletes an item it shared: deleting the item does not delete its share links
await utility.hook["share/delete-by-resource"]("event", eventUuid);
await utility.hook["shared/delete"](eventUuid, "event");
// → nothing
```

<a id="share-get-by-resource"></a>

**`share/get-by-resource`**

```ts
utility.hook["share/get-by-resource"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<ShareLink[]>
```

Returns the share links of an item, oldest first, with their `token` and `url`. Expired links are included.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [ShareLink](types.md#sharelink)

Example:

```ts
// the share links of an item, oldest first - the expired ones as well
const share = await utility.hook["share/get-by-resource"]("event", eventUuid);
const active = share.filter(item => !item.expires_at || new Date(item.expires_at) > new Date());
// → [{ uuid: "1e8b…", name: "Summer party for the press", url: "/share?token=Xk3…", expires_at: …, … }]
```

<a id="share-resolve"></a>

**`share/resolve`**

```ts
utility.hook["share/resolve"](
    token: string
): Promise<{ share: ShareLink; data: ResourceBase | null }>
```

Returns the share link of `token` and the item it opens. For a file or a directory `data` is `null`.

- **Types:** [ShareLink](types.md#sharelink), [ResourceBase](types.md#resourcebase)
- **Throws:** `404` - the token is unknown or expired, or the shared item is gone

Example:

```ts
// the item a share link opens - throws 404 when the token is unknown or expired or the item is gone
const { share, data } = await utility.hook["share/resolve"](token);
// → { share: { uuid: "1e8b…", resource: "event", message: "The program as of today", … },
//     data: { uuid: "77c2…", title: "Summer party", … } } - data is null for a file or a directory
```

<a id="share-update"></a>

**`share/update`** - records `<resource>.share.update`

```ts
utility.hook["share/update"](
    shareUuid: ResourceUUID,
    shareData: Pick<Share, "name" | "message" | "updated_by"> & { expires_at?: Date | string | null },
    options?: EventHookOptions
): Promise<ShareLink>
```

Changes the `name`, the `message` and the expiry (`expires_at`) of a share link and returns it. An empty `name` keeps the current one; a `message` left out stays, an empty one is removed. `expires_at` left out keeps the date, `null` keeps the link open until it is deleted; the token of the link gets the same date.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Share](types.md#share), [EventHookOptions](types.md#eventhookoptions), [ShareLink](types.md#sharelink)
- **Throws:** `share with uuid <uuid> not found` - no share has this uuid
- **Note:** It records the event only when something changed.

Example:

```ts
// a new message of a share link, open for two more weeks - an empty name keeps the current one, an empty message
// removes it, `expires_at: null` keeps the link open until it is deleted
const { uuid: updated_by } = utility.session.getIssuer();
const share = await utility.hook["share/update"](shareUuid, {
    name: "Summer party for the press",
    message: "The program, updated with the line-up",
    expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    updated_by
});
// → { uuid: "1e8b…", name: "Summer party for the press", message: "The program, updated with the line-up", … }
```

### Scheduled publications

When an item goes online or offline on its own. See [content.md](content.md#publishing-at-a-set-time).

The fields, the API and the events of scheduled publications are in [resources.md](resources.md#scheduled-publications).

<a id="publication-execute"></a>

**`publication/execute`**

```ts
utility.hook["publication/execute"](): Promise<void>
```

Brings the items online and offline whose time has come. hubsome calls it every minute.

- **Note:** The change is an update of the item like any other, by `core`: its event, its webhooks and the caches follow.

<a id="publication-schedule"></a>

**`publication/schedule`** - records `<resource>.publication.schedule`

```ts
utility.hook["publication/schedule"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    time: { publish_at?: Date | null; unpublish_at?: Date | null },
    options?: { updated_by?: ResourceUUID | null }
): Promise<PublicationRaw | null>
```

Sets when an item goes online (`publish_at`) and offline (`unpublish_at`) on its own - a page, a post, an article or an item of a custom resource with `published`. `null` for none, both `null` take the times out.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [PublicationRaw](types.md#publicationraw)
- **Returns:** The times as they are stored, or `null`.
- **Throws:** `publication_past` (422) - a time that has passed
- **Throws:** `publication_invalid` (422) - no date, or both the same
- **Throws:** `publication_not_offered` (422) - the resource has no `published`
- **Throws:** `not_found` (404)
- **Note:** The item is not changed until then. The schedule runs every minute.
- **Note:** Records `publication/schedule` on the item.

### Versions

What a page, a post, a template or an item of a custom resource that keeps versions (`revision`) was after each change. See [content.md](content.md#versions).

The fields, the API and the events of versions are in [resources.md](resources.md#versions).

<a id="revision-compare"></a>

**`revision/compare`**

```ts
utility.hook["revision/compare"](revisionUuid: ResourceUUID): Promise<RevisionChange[]>

interface RevisionChange {
    key: string;
    line: (DiffLine | null)[];
}
```

Tells what changes when a version is brought back, from the item as it is now to the version.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Returns:** A list of `{ key, line }`, one per column, link or field that differs - `line` holds `{ kind, text }` (`same`, `added`, `removed`), or `null` where unchanged lines were left out.
- **Throws:** `not_found` (404) - no such version, or its item is gone

<a id="revision-list"></a>

**`revision/list`**

```ts
utility.hook["revision/list"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<Revision[]>
```

Lists the versions of an item, the latest first - the first one is what the item is now.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [Revision](types.md#revision)
- **Returns:** A list of `{ uuid, created_at, created_by, … }`, without the data of the versions.

<a id="revision-restore"></a>

**`revision/restore`**

```ts
utility.hook["revision/restore"](
    revisionUuid: ResourceUUID,
    options?: { updated_by?: ResourceUUID | null }
): Promise<SharedTemplate>
```

Brings a version of an item back, as a new change on top - the state before it stays a version as well.

- **Types:** [ResourceUUID](types.md#resourceuuid), [SharedTemplate](types.md#sharedtemplate)
- **Returns:** The item as it is now.
- **Throws:** `not_found` (404) - no such version, or its item is gone
- **Note:** Whether the item is published, its slug (or the id of a template), its images and its translations stay as they are.
- **Note:** A tag, a policy or an author that does not exist anymore is left out.

### Search

<a id="search-backend"></a>

**`search/backend`**

```ts
utility.hook["search/backend"](
    query: string,
    options?: SearchOptions
): Promise<Record<string, any[]>>
```

Searches every list of the cache for `query`, a substring without regard to case, in the identifiers, reference numbers, names, descriptions, titles, content, slugs and addresses, and the property that names the items of each custom resource. `options.resource` limits the resources, `options.property` replaces the properties searched.

- **Types:** [SearchOptions](types.md#searchoptions)
- **Returns:** An object with one list of matching items per resource searched.
- **Throws:** `no query parameter defined`
- **Throws:** `invalid search query` - `query` holds characters a search does not take
- **Note:** Checks no permission: it finds items of every resource. Filter the results before handing them on.
- **Note:** It also lists entries that are no items of a resource, each under its group and marked `_entry: true` (type `SearchEntry`): the pages of the backend under `menu` (the navigation and the overview of the settings), the entries of `search/register` with the target `backend` and those of `options.entry`. With `options.session_id` they are in the language of its user and leave out the pages the user may not open.

Example:

```ts
// every page, post and event containing "summer" - it checks no permission, so filter the results before
// handing them on
const result = await utility.hook["search/backend"]("summer", { resource: ["page", "post", "event"] });
// → { page: [{ uuid: "5c1f…", title: "Summer opening hours", … }], post: [], event: [{ uuid: "77c2…", … }] }
```

<a id="search-frontend"></a>

**`search/frontend`**

```ts
utility.hook["search/frontend"](
    sessionId: SessionId,
    query: string,
    options?: SearchOptions
): Promise<Record<string, any>>
```

Searches what the session `sessionId` may see for `query` and skips pages and posts marked Exclude from search. An item is found when every word of the query is in it, whatever the order, the case, the accents or the spelling of an umlaut. By default it searches the lists of the signed-in member (the pages, posts and articles a policy opens for them); `options.core: true` searches the lists of the session, e.g. its pages and posts. See [content.md](content.md#search).

- **Types:** [SessionId](types.md#sessionid), [SearchOptions](types.md#searchoptions)
- **Returns:** An object with a list of the matching items per resource searched, by its code (`{ page: […], post: […] }`), what fits best first - `_score` says how well: a hit in the title counts more than one in the text, a whole word more than a part. A resource without a match has an empty list. With `options.resource`, `options.limit_resource` cuts each list to that many items.
- **Throws:** `no query parameter defined`
- **Throws:** `invalid search query` - `query` holds characters a search does not take
- **Throws:** `no session data found for session …`, `can not determine issuer of frontend session`
- **Note:** Without `options.property` it searches articles, businesses, files, pages and posts only, each by its own properties (e.g. pages by title, content, slug and address).
- **Note:** A guest finds nothing without `options.core: true`.
- **Note:** The content of the cards Members only is not searched, and it is cut out of the `html` of the pages and posts it returns.
- **Note:** It also lists entries that are no items of a resource, each under its group and marked `_entry: true` (type `SearchEntry`): those of `search/register` with the target `frontend` and those of `options.entry` - e.g. the sections of a theme. An entry whose group is the code of a resource is appended to the list of that resource.

Example:

```ts
// a search box of a theme: what the visitor of the session may see, at most 5 pages and 5 posts - and the
// sections of the landing page, which are no items of a resource
const result = await utility.hook["search/frontend"](utility.session.id, query, {
    core: true,
    resource: ["page", "post", "section"],
    limit_resource: 5,
    entry: [
        { group: "section", title: "Opening hours", keyword: ["open", "hours"], url: "/#opening-hours" },
        { group: "section", title: "How to find us", keyword: ["address", "map"], url: "/#location" }
    ]
});
// → { page: [{ uuid: "5c1f…", title: "About us", url: "/about", … }], post: [],
//     section: [{ group: "section", title: "Opening hours", url: "/#opening-hours", _entry: true, … }] }
```

<a id="search-register"></a>

**`search/register`**

```ts
utility.hook["search/register"](definition: SearchSourceDefinition): Promise<void>
```

Registers a source of entries for a search that are no items of a resource - e.g. the sections of a theme, the pages of an external service or a page of the backend an extension adds. `target` is `backend` for the main search of the backend (`search/backend`) or `frontend` for the search of the website (`search/frontend`). `entry` is a list of entries hubsome matches against the query (by title, description, keywords and address), or a function `(query, context)` that returns the entries matching the query itself - with the session, its issuer and language and `translate` in `context`. Call it in the `init` of an extension: sources hold until the next boot.

- **Types:** [SearchSourceDefinition](types.md#searchsourcedefinition)
- **Throws:** A message naming the problem - `code` is no lower case name of 2 to 63 characters, `target` is not `backend` or `frontend`, `entry` is no list or function, or an entry of the list lacks `group`, `title` or `url`
- **Note:** Registering a code again replaces the source.
- **Note:** A function that throws is left out of the search, it does not break it. What it returns is taken as it is, but entries without `group`, `title` or `url`.
- **Note:** In the backend, an entry leading to a page of the backend (below its namespace) is shown only to a user who may open that page; `component` adds the components of a role of which the user needs one.

Example:

```ts
// in the init of an extension: the search of the website finds the products of an external shop, and the main
// search of the backend the page of the extension below the settings
await utility.hook["search/register"]({
    code: "shop",
    target: "frontend",
    entry: async (query, context) => {
        const response = await fetch(`https://shop.example/api/search?q=${encodeURIComponent(query)}&lang=${context.locale}`);
        const product = await response.json() as { name: string; teaser: string; link: string }[];
        return product.map(item => ({ group: "product", title: item.name, description: item.teaser, url: item.link }));
    }
});
await utility.hook["search/register"]({
    code: "shop-backend",
    target: "backend",
    entry: [{
        group: "menu",
        title: "Shop connection",
        description: "Settings",
        keyword: ["shop", "products"],
        url: "/backend/setting/shop",
        icon: "inventory-2",
        component: ["setting"]
    }]
});
// → nothing - the sources hold until the next boot
```

## Commerce

[Articles](#articles) · [Carts](#carts) · [Orders](#orders) · [Payments](#payments) · [Payment methods](#payment-methods) · [Subscriptions](#subscriptions) · [Vouchers](#vouchers) · [Promotions](#promotions) · [Tax rates](#tax-rates) · [Units](#units) · [Countries](#countries) · [Currencies](#currencies)

### Articles

The fields, the API and the events of articles are in [resources.md](resources.md#articles).

<a id="article-create"></a>

**`article/create`** - records `article.create`

```ts
utility.hook["article/create"](articleData: ArticleInsert): Promise<Article>
```

Creates an article from the fields given and returns it. Values of custom fields go along by their code (`{ "<code>": value }`) or as `field: [{ code, value }]`; the article and its field values are saved together or not at all.

- **Types:** [ArticleInsert](types.md#articleinsert), [Article](types.md#article)
- **Returns:** The article as the cache holds it - with its currency, unit and tax rate, and what is made when it is read: `sold_out`, `purchasable` and `stock_available`.
- **Note:** The linked items `child`, `tag` and `promotion` are not saved here - set them with `article/update`.

Example:

```ts
// an article with a stock of 25 - every sale reduces it, at 0 it is sold out. a donation or a service without
// a limit is created with `stock_managed: false` instead
const article = await utility.hook["article/create"]({
    name: "Hoodie",
    slug: "hoodie",
    description: "Organic cotton, printed in Berlin",
    price_sales: 49,
    price_cost: 18.5,
    stock: 25,
    stock_managed: true,
    published: true,
    tax_rate_uuid: taxRateUuid,
    currency_uuid: currencyUuid
});
// → { uuid: "b3e0…", name: "Hoodie", price_sales: 49, stock: 25, stock_managed: true, sold_out: false,
//     purchasable: true, stock_available: 25, currency: { iso_code: "EUR", … }, tax_rate: { … }, … }
```

<a id="article-delete"></a>

**`article/delete`** - records `article.delete`

```ts
utility.hook["article/delete"](articleUuid: Article["uuid"]): Promise<void>
```

Deletes an article by its uuid, together with its links to variants, tags and promotions and its media files.

- **Types:** [Article](types.md#article)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item

Example:

```ts
// the article is gone with its links to variants, tags and promotions and its media files - orders keep their
// snapshot of it
await utility.hook["article/delete"](articleUuid);
// → nothing
```

<a id="article-stock-check"></a>

**`article/stock/check`**

```ts
utility.hook["article/stock/check"](items: StockItem[]): Promise<void>
```

Checks whether the articles `items` (`{ uuid, amount }`, the amounts of the same uuid added up) can be bought in their amounts. Read from the cache, it reserves nothing - another buyer may still be faster, `article/stock/reserve` decides. See [commerce.md](commerce.md#stock).

- **Throws:** `article <name> is sold out` - 409, reason `sold_out`
- **Throws:** `article <name> is only available <n> times` - 409, reason `insufficient_stock`
- **Throws:** `article <uuid> not found` - 409, reason `not_found`
- **Note:** The error carries `data: { article_uuid, stock_available }`.

Example:

```ts
// before showing a checkout: can the visitor buy 2 hoodies and 1 cap? it reserves nothing - another buyer may be
// faster, article/stock/reserve decides
try {
    await utility.hook["article/stock/check"]([
        { uuid: articleUuid, amount: 2 },
        { uuid: articleOtherUuid, amount: 1 }
    ]);
    // → nothing - all of them can be bought
} catch (error) {
    // a 409 with the reason sold_out, insufficient_stock or not_found, and
    // data: { article_uuid: "b3e0…", stock_available: 1 }
    console.log(error);
}
```

<a id="article-stock-release"></a>

**`article/stock/release`** - records `article.stock`

```ts
utility.hook["article/stock/release"](
    change: StockChange[],
    options?: Pick<StockOptions, "order_uuid">
): Promise<void>

interface StockOptions {
    allow_negative?: boolean;
    order_uuid?: ResourceUUID | null;
}
```

Gives back the stock `article/stock/reserve` took (`change`). An article deleted in between, or whose stock is no longer kept, is left out. `options.order_uuid` goes into the events.

Example:

```ts
// what article/stock/reserve took comes back when the payment fails
const { change } = await utility.hook["article/stock/reserve"]([{ uuid: articleUuid, amount: 2 }]);
if (!paid) {
    await utility.hook["article/stock/release"](change);
}
// → nothing - an article deleted in between, or whose stock is no longer kept, is left out
```

<a id="article-stock-reserve"></a>

**`article/stock/reserve`** - records `article.stock`, `article.sold_out`

```ts
utility.hook["article/stock/reserve"](
    items: StockItem[],
    options?: StockOptions
): Promise<StockReserveResult>

interface StockItem {
    uuid: ResourceUUID;
    amount: number;
}

interface StockOptions {
    allow_negative?: boolean;
    order_uuid?: ResourceUUID | null;
}

interface StockReserveResult {
    change: StockChange[];
    oversold: ResourceUUID[];
}
```

Takes the amounts off the articles with a kept stock (`stock_managed`) - in one transaction with the rows locked, all or nothing. An article without a kept stock is only refused when it is marked as sold out. See [commerce.md](commerce.md#stock).

- **Returns:** `{ change, oversold }` - `change` is what was taken (hand it to `article/stock/release`), `oversold` the articles sold beyond their stock with `allow_negative`.
- **Throws:** `article <name> is sold out` - 409, reason `sold_out` - not with `allow_negative`
- **Throws:** `article <name> is only available <n> times` - 409, reason `insufficient_stock` - not with `allow_negative`
- **Throws:** `article <uuid> not found` - 409, reason `not_found` - not with `allow_negative`
- **Note:** `options.allow_negative`: for a sale that is paid already - never refused, the stock may become negative. `options.order_uuid` goes into the events.

Example:

```ts
// an extension that takes the payment itself: the stock is taken first - all or nothing, a 409 when an article
// can not be bought in its amount - and given back with article/stock/release if the payment fails
const { change } = await utility.hook["article/stock/reserve"]([
    { uuid: articleUuid, amount: 2 },
    { uuid: articleOtherUuid, amount: 1 }
]);
// → { change: [{ uuid: "b3e0…", amount: 2 }, { uuid: "0f6d…", amount: 1 }], oversold: [] } - an article whose
//   stock is not kept is not in change
```

<a id="article-update"></a>

**`article/update`** - records `article.update`

```ts
utility.hook["article/update"](articleData: ArticleUpdate): Promise<Article>
```

Saves an article, found by its `uuid`, and returns it. It writes the whole article: a field left out is emptied (`published` turns `false`), and the lists `child`, `tag` and `promotion` replace the linked items - a list left out removes them.

- **Types:** [ArticleUpdate](types.md#articleupdate), [Article](types.md#article)
- **Throws:** `missing uuid` - no `uuid` given
- **Note:** To change single fields, read the article and send it back whole. Values of custom fields are saved for the codes given only.
- **Note:** `stock_managed` and `sold_out_manual` keep their values when left out.

Example:

```ts
// a new price and 50 more in stock. the hook writes the whole article - read it and send it back with every
// field, a field left out is emptied (published turns false) and a list left out unlinks its items
const article = utility.hook["cache/get-resource-by-key"]<Article>("article", "uuid", articleUuid);
const updated = await utility.hook["article/update"]({
    uuid: article.uuid,
    reference_number: article.reference_number,
    name: article.name,
    slug: article.slug,
    page_uuid: article.page_uuid,
    sitemap_exclude: article.sitemap_exclude,
    version: article.version,
    published: article.published,
    description: article.description,
    price_sales: 45,
    price_cost: article.price_cost,
    stock: article.stock + 50,
    stock_managed: article.stock_managed,
    sold_out_manual: article.sold_out_manual,
    vendor_uuid: article.vendor_uuid,
    currency_uuid: article.currency_uuid,
    unit_uuid: article.unit_uuid,
    tax_rate_uuid: article.tax_rate_uuid,
    tag: article.tag?.map(item => item.uuid) ?? null,
    child: article.child?.map(item => item.uuid) ?? null
});
// → { uuid: "b3e0…", name: "Hoodie", price_sales: 45, stock: 75, sold_out: false, purchasable: true,
//     stock_available: 75, tag: [ … ], … }
```

### Carts

The fields, the API and the events of carts are in [resources.md](resources.md#carts).

<a id="cart-add-article"></a>

**`cart/add-article`**

```ts
utility.hook["cart/add-article"](
    cartUuid: Cart["uuid"],
    articleUuid: Article["uuid"]
): Promise<void>
```

Adds one unit of the article `articleUuid` to the cart `cartUuid`.

- **Types:** [Cart](types.md#cart), [Article](types.md#article)
- **Throws:** `cart with uuid <uuid> not found` - no such cart
- **Throws:** `article … is sold out`, `article … is only available … times`, `article … not found` - 409, see the note
- **Note:** Checked with the amount the cart holds afterwards: an article that is sold out or short of stock, or an unknown uuid, throws a 409 (`sold_out`, `insufficient_stock`, `not_found`, with `data: { article_uuid, stock_available }`) and is not added.

Example:

```ts
// the button "Add" of an extension: one unit more of the article - an article that can not be bought once more
// throws a 409 (sold_out, insufficient_stock, not_found) and is not added
await utility.hook["cart/add-article"](cartUuid, articleUuid);
// → nothing - cart/get reads the cart with its lines and totals again
```

<a id="cart-checkout"></a>

**`cart/checkout`** - records `order.oversold`

```ts
utility.hook["cart/checkout"](
    cartUuid: ResourceUUID,
    orderData: OrderInsert,
    options?: OrderStockOptions
): Promise<Order>
```

Creates an order of the lines of the cart `cartUuid`, then deletes the cart. The lines keep a snapshot of the articles as they are now; `orderData` gives the owner, the addresses, `status` (`pending` by default) and `source` (`core` by default). The same as `order/create-from-cart`.

- **Types:** [ResourceUUID](types.md#resourceuuid), [OrderInsert](types.md#orderinsert), [OrderStockOptions](types.md#orderstockoptions), [Order](types.md#order)
- **Returns:** The new order with its lines and totals. Its `reference_number` is a uuid unless one is given.
- **Throws:** `cart with uuid <uuid> not found` - no such cart
- **Throws:** `no articles in cart <uuid>` - the cart is empty
- **Throws:** `article … is sold out`, `article … is only available … times`, `article … not found` - 409 (`sold_out`, `insufficient_stock`, `not_found`): an article can not be bought in its amount - with `stock: reserve`, before anything is written
- **Note:** Every article of the cart needs a tax rate and a currency, or the checkout fails.
- **Note:** Unlike `order/create` it records no `order.create` event - react to `payment.create` instead.
- **Note:** `options.stock`: `reserve` (the default) reduces the stock and refuses an article that can not be bought; `oversell` (paid already) reduces it, never refuses, marks the order `stock_oversold` and records `order.oversold`; `reserved`: the caller reduced it, `options.stock_change` is what it took. An order that fails gives its stock back. See [commerce.md](commerce.md#stock).

Example:

```ts
// the order of the lines of the cart - the stock is reserved, then the cart is deleted. the same as
// order/create-from-cart
const cart = await utility.hook["cart/get"](cartUuid);
const order = await utility.hook["cart/checkout"](cart.uuid, {
    resource: cart.resource,
    resource_uuid: cart.resource_uuid,
    status: "pending",
    source: "extension",
    invoice_street: "Hauptstraße",
    invoice_street_number: "12",
    invoice_postal_code: "10115",
    invoice_city: "Berlin",
    invoice_country_uuid: countryUuid
});
// → { uuid: "c90a…", reference_number: "00042", status: "pending", stock_change: [{ uuid: "b3e0…", amount: 2 }],
//     article: [{ name: "Hoodie", amount: 2, snapshot: { … }, … }], total: { … }, … }
```

<a id="cart-clear"></a>

**`cart/clear`**

```ts
utility.hook["cart/clear"](cartUuid: Cart["uuid"]): Promise<void>
```

Removes every line of the cart `cartUuid` and keeps the cart.

- **Types:** [Cart](types.md#cart)
- **Throws:** `cart with uuid <uuid> not found` - no such cart

Example:

```ts
// empties the cart and keeps it, e.g. for the button "Empty cart"
await utility.hook["cart/clear"](cartUuid);
// → nothing - the cart has no lines and its totals are 0
```

<a id="cart-create"></a>

**`cart/create`**

```ts
utility.hook["cart/create"](cartData: CartInsert): Promise<Cart>
```

Creates an empty cart for the owner `resource`, `resource_uuid` and returns it. `identifier` (e.g. `shop`) is required, although the type lets it out.

- **Types:** [CartInsert](types.md#cartinsert), [Cart](types.md#cart)
- **Note:** It does not look for an existing cart: a second cart of the owner with the same identifier can be created, and `cart/get-by-owner` then finds only one of them.

Example:

```ts
// the cart "shop" of the member of the session. it does not look for an existing one - read it with
// cart/get-by-owner first, or the member gets a second cart of the same identifier
const { resource, uuid } = utility.session.getIssuer();
const cart = await utility.hook["cart/create"]({ resource, resource_uuid: uuid, identifier: "shop" });
// → { uuid: "4a7c…", resource: "member", resource_uuid: "e2d1…", identifier: "shop", article: null,
//     total: { amount: 0, net: { price_sales: 0, … }, gross: { price_sales: 0 } }, currency: { iso_code: "EUR", … }, … }
```

<a id="cart-delete"></a>

**`cart/delete`**

```ts
utility.hook["cart/delete"](
    cartUuid: Cart["uuid"],
    options?: { cache_rebuild?: boolean }
): Promise<void>
```

Deletes the cart `cartUuid` with its lines.

- **Types:** [Cart](types.md#cart)
- **Throws:** `cart with uuid <uuid> not found` - no such cart
- **Note:** With `cache_rebuild: false` the sessions of the visitors are not refreshed afterwards - for deleting many carts in a row.

Example:

```ts
// the carts of the payment providers that were left behind - cache_rebuild: false while deleting many, the
// sessions are refreshed once at the end
const cart = utility.hook["cache/get-resource"]<Cart>("cart") ?? [];
for (const item of cart.filter(entry => entry.identifier === "paypal" && !entry.article?.length)) {
    await utility.hook["cart/delete"](item.uuid, { cache_rebuild: false });
}
// → nothing
```

<a id="cart-delete-article"></a>

**`cart/delete-article`**

```ts
utility.hook["cart/delete-article"](
    cartUuid: Cart["uuid"],
    articleUuid: Article["uuid"]
): Promise<void>
```

Removes the article `articleUuid` from the cart `cartUuid`: every line and every unit of it, not one unit.

- **Types:** [Cart](types.md#cart), [Article](types.md#article)
- **Throws:** `cart with uuid <uuid> not found` - no such cart

Example:

```ts
// the button "Remove" of a line: the article leaves the cart with every unit of it - cart/set-article sets a lower
// amount instead
await utility.hook["cart/delete-article"](cartUuid, articleUuid);
// → nothing
```

<a id="cart-delete-by-owner"></a>

**`cart/delete-by-owner`**

```ts
utility.hook["cart/delete-by-owner"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    options?: { cache_rebuild?: boolean }
): Promise<void>
```

Deletes every cart of the owner `resource`, `resourceUuid` with their lines. An owner without carts is no error.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Note:** With `cache_rebuild: false` the sessions of the visitors are not refreshed afterwards - for deleting in batches.

Example:

```ts
// every cart of a member, e.g. when the member is deleted - an owner without carts is no error
await utility.hook["cart/delete-by-owner"]("member", memberUuid);
// → nothing
```

<a id="cart-get"></a>

**`cart/get`**

```ts
utility.hook["cart/get"](cartUuid: ResourceUUID): Promise<Cart>
```

Returns the cart `cartUuid` with its lines, its owner (`issuer`), its totals and its currency.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Cart](types.md#cart)
- **Throws:** `cart with uuid <uuid> not found` - no such cart
- **Throws:** `can not identify cart issuer` - the owner of the cart no longer exists
- **Note:** The totals and the currency are explained in [commerce.md](commerce.md#carts).

Example:

```ts
// a cart with its lines, its owner and its totals - e.g. to show it in a mini cart
const cart = await utility.hook["cart/get"](cartUuid);
const line = (cart.article ?? []).map(item => `${item.name}: ${item.price_sales} ${cart.currency.symbol}`);
// → { uuid: "4a7c…", identifier: "shop", issuer: { uuid: "e2d1…", … }, article: [{ name: "Hoodie", … }],
//     total: { amount: 3, net: { price_sales: 98, price_cost: 37, marge: 61 }, gross: { price_sales: 116.62 } },
//     currency: { iso_code: "EUR", symbol: "€", … }, … }
```

<a id="cart-get-by-owner"></a>

**`cart/get-by-owner`**

```ts
utility.hook["cart/get-by-owner"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    identifier?: Cart["identifier"]
): Promise<Cart>
```

Returns the cart of the owner `resource`, `resourceUuid` with the `identifier`, with its lines and totals like `cart/get`.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [Cart](types.md#cart)
- **Throws:** `cart for resource <resource> with uuid <uuid> not found` - the owner has no cart with this identifier
- **Note:** Give `identifier`: left out, no cart is found.

Example:

```ts
// the cart "shop" of the member of the session - give the identifier, without it no cart is found
const { resource, uuid } = utility.session.getIssuer();
let cart: Cart;
try {
    cart = await utility.hook["cart/get-by-owner"](resource, uuid, "shop");
} catch {
    // the member has no cart "shop" yet
    cart = await utility.hook["cart/create"]({ resource, resource_uuid: uuid, identifier: "shop" });
}
// → the cart as cart/get returns it
```

<a id="cart-initialize"></a>

**`cart/initialize`**

```ts
utility.hook["cart/initialize"](
    resource: string,
    resourceUuid: ResourceUUID,
    identifier?: string | null
): Promise<Cart>
```

Returns the cart of the owner `resource`, `resourceUuid` with the `identifier` (`shop` without one) - and creates it when the owner has none yet.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Cart](types.md#cart)
- **Throws:** `invalid cart resource` - `resource` is not `guest`, `member` or a custom resource on the member template
- **Note:** The listeners of a theme (`@hubsome/cart/*`) and the buttons of PayPal (`paypal`) and Stripe (`stripe`) find their cart through it, see [commerce.md](commerce.md#carts).

Example:

```ts
// the cart "shop" of the visitor - created the first time it is needed
const { resource, uuid } = utility.session.getIssuer();
const cart = await utility.hook["cart/initialize"](resource, uuid, "shop");
// → the cart as cart/get returns it - a new one without lines
```

<a id="cart-remove-article"></a>

**`cart/remove-article`**

```ts
utility.hook["cart/remove-article"](
    cartUuid: Cart["uuid"],
    articleUuid: Article["uuid"],
    amount?: number
): Promise<void>
```

Takes `amount` units (default 1) of the article `articleUuid` out of the cart `cartUuid`, from its last line on. The other lines keep their amount, comment and price. With no unit left, the article is gone from the cart (`cart/delete-article`); an article the cart does not hold changes nothing.

- **Types:** [Cart](types.md#cart), [Article](types.md#article)
- **Throws:** `the amount to remove is a whole number from 1`
- **Throws:** `cart with uuid <uuid> not found` - no such cart

Example:

```ts
// the button "−" of a line: one unit less - the last unit takes the article out of the cart
await utility.hook["cart/remove-article"](cartUuid, articleUuid);
// two units less at once
await utility.hook["cart/remove-article"](cartUuid, articleUuid, 2);
// → nothing
```

<a id="cart-set-amount"></a>

**`cart/set-amount`**

```ts
utility.hook["cart/set-amount"](
    cartUuid: Cart["uuid"],
    articleUuid: Article["uuid"],
    amount: number
): Promise<void>
```

Sets how many units of the article `articleUuid` the cart `cartUuid` holds - `0` takes the article out. Fewer units are taken from its last line on, more are added to it; the other lines keep amount, comment and price.

- **Types:** [Cart](types.md#cart), [Article](types.md#article)
- **Throws:** `the amount of an article in a cart is a whole number from 0`
- **Throws:** `cart with uuid <uuid> not found` - no such cart
- **Throws:** `article … is sold out`, `article … is only available … times`, `article … not found` - 409 (`sold_out`, `insufficient_stock`, `not_found`) for more units than can be bought

Example:

```ts
// the quantity a buyer typed into a line - more units are checked against the stock (409 sold_out,
// insufficient_stock), 0 takes the article out
await utility.hook["cart/set-amount"](cartUuid, articleUuid, 3);
// → nothing - cart/get reads the cart with its lines and totals again
```

<a id="cart-set-article"></a>

**`cart/set-article`**

```ts
utility.hook["cart/set-article"](
    cartUuid: ResourceUUID,
    articleUuidArray: (ResourceUUID | CartLine | Article)[] | null,
    options?: { stock_check?: boolean }
): Promise<void>
```

Replaces the lines of the cart `cartUuid`. Each item is an article uuid (one unit) or a `CartLine` `{ uuid, amount?, comment?, price_sales? }` that sets the amount, a comment or another net price of its line. `null` or an empty list empties the cart.

- **Types:** [ResourceUUID](types.md#resourceuuid), [CartLine](types.md#cartline), [Article](types.md#article)
- **Returns:** Nothing - `cart/get` reads the cart with its lines and totals.
- **Throws:** `cart with uuid <uuid> not found` - no such cart
- **Throws:** `invalid type <type>` - an item is neither a uuid nor an object
- **Throws:** `article … is sold out`, `article … is only available … times`, `article … not found` - 409 (`sold_out`, `insufficient_stock`, `not_found`): an article can not be bought in its amount
- **Note:** Values that are `0` or empty are ignored: `amount: 0` counts as one unit.
- **Note:** `options.stock_check: false` skips the check of the stock, e.g. for lines that are checked by the order itself.

Example:

```ts
// the cart of the member of the session - created on the first call
const { resource, uuid } = utility.session.getIssuer();
const cart = await utility.hook["cart/get-by-owner"](resource, uuid).catch(() =>
    utility.hook["cart/create"]({ resource, resource_uuid: uuid })
);
// two hoodies with a comment, and one unit of another article - an article that can not be bought in its amount
// throws a 409 (sold_out, insufficient_stock, not_found) and leaves the cart as it was
await utility.hook["cart/set-article"](cart.uuid, [
    { uuid: articleUuid, amount: 2, comment: "Size L" },
    "0f6d2a9e-5b8c-4c1d-a7e3-2b9f8c4d6e10"
]);
// → nothing - cart/get reads the cart with its lines and totals again
```

<a id="cart-set-voucher"></a>

**`cart/set-voucher`**

```ts
utility.hook["cart/set-voucher"](cartUuid: Cart["uuid"], code: string | null): Promise<Cart>
```

Enters the voucher `code` for the cart `cartUuid` - checked for the owner of the cart like `voucher/validate`. `null` or an empty code takes the voucher out.

- **Types:** [Cart](types.md#cart)
- **Returns:** The cart, with `voucher`, `total.subtotal` and `total.discount`.
- **Throws:** the code of `voucher/validate` (`voucher_not_found`, `voucher_expired`, `voucher_exhausted`, …) - the voucher can not be redeemed
- **Throws:** `voucher_article_mismatch` - the voucher is meant for articles the cart does not hold
- **Note:** The voucher is checked again whenever the cart is read: one that can not be redeemed anymore stays entered, but takes nothing off - the cart carries why in `voucher_error`. It is redeemed when the cart becomes an order, see [commerce.md](commerce.md#vouchers-in-the-cart).

Example:

```ts
// the voucher field of a cart - a code that can not be redeemed throws its code, e.g. voucher_expired
try {
    const cart = await utility.hook["cart/set-voucher"](cartUuid, "SUMMER10");
    // → { voucher: { code: "SUMMER10", type: "percentage", value: 10, … }, total: { gross: { price_sales: 107.1 },
    //     subtotal: { gross: { price_sales: 119 }, … }, discount: { net: 10, gross: 11.9 }, … }, … }
    void cart;
} catch (code) {
    // → "voucher_expired"
    void code;
}
// null takes it out again
await utility.hook["cart/set-voucher"](cartUuid, null);
```

### Orders

The fields, the API and the events of orders are in [resources.md](resources.md#orders).

<a id="order-cancel"></a>

**`order/cancel`** - records `order.cancel`

```ts
utility.hook["order/cancel"](
    orderUuid: ResourceUUID,
    options?: { updated_by?: string | null }
): Promise<Order>
```

Cancels the order `orderUuid`: its status becomes `cancelled`, and the stock it took (`stock_change`) is given back once (`stock_released`). An order from before the stock was kept gives nothing back. The payment is not refunded - that is done at the provider.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Order](types.md#order)
- **Returns:** The order. One already cancelled is returned unchanged.
- **Throws:** `order with uuid <uuid> not found` - no such order

Example:

```ts
// the status becomes cancelled and the stock the order took comes back once - the payment is refunded at the
// provider, not here
const order = await utility.hook["order/cancel"](orderUuid, { updated_by: utility.session.getIssuer().uuid });
// → { uuid: "c90a…", status: "cancelled", stock_released: true, … } - an order cancelled already comes back
//   unchanged
```

<a id="order-create"></a>

**`order/create`** - records `order.create`, `order.oversold`

```ts
utility.hook["order/create"](
    orderData: Order,
    articleUuidArray: Article["uuid"][],
    options?: OrderStockOptions
): Promise<Order>
```

Creates an order of the articles `articleUuidArray` for the owner in `orderData` (`resource`, `resource_uuid`) and returns it. Each uuid is one unit at the current price - repeat a uuid for more units; the lines keep a snapshot of the articles. `status` is `pending` and `source` `core` unless given.

- **Types:** [Order](types.md#order), [Article](types.md#article), [OrderStockOptions](types.md#orderstockoptions)
- **Throws:** `invalid article array input` - no article given
- **Note:** Every article needs a tax rate and a currency, or the order fails.
- **Note:** `options` as for `order/create-from-cart` - the renewals of subscriptions use `oversell`.

Example:

```ts
// an order of articles without a cart: each uuid is one unit at the current price - the uuid twice is 2 units.
// the type asks for an Order, the fields of an OrderInsert are enough
const orderData: OrderInsert = {
    resource: "member",
    resource_uuid: memberUuid,
    status: "confirmed",
    source: "extension",
    invoice_street: "Hauptstraße",
    invoice_street_number: "12",
    invoice_postal_code: "10115",
    invoice_city: "Berlin",
    invoice_country_uuid: countryUuid
};
const order = await utility.hook["order/create"](orderData as Order, [articleUuid, articleUuid, articleOtherUuid]);
// → { uuid: "c90a…", status: "confirmed", article: [{ name: "Hoodie", amount: 2, … }, { name: "Cap", amount: 1, … }],
//     total: { net: { price_sales: 113 }, gross: { price_sales: 134.47 }, tax: [ … ], amount: 3 }, … }
```

<a id="order-create-from-cart"></a>

**`order/create-from-cart`** - records `order.oversold`

```ts
utility.hook["order/create-from-cart"](
    cartUuid: ResourceUUID,
    orderData: OrderInsert,
    options?: OrderStockOptions
): Promise<Order>
```

Creates an order of the lines of the cart `cartUuid`, then deletes the cart. The lines keep a snapshot of the articles as they are now, with the discount of the voucher of the cart; `orderData` gives the owner, the addresses, `email`, `locale`, `payment_method_uuid`, `status` (`pending` by default) and `source` (`core` by default).

- **Types:** [ResourceUUID](types.md#resourceuuid), [OrderInsert](types.md#orderinsert), [OrderStockOptions](types.md#orderstockoptions), [Order](types.md#order)
- **Returns:** The new order with its lines and totals. Its `reference_number` is the next order number of the settings (`setting.core.order.reference`) unless one is given.
- **Throws:** `cart with uuid <uuid> not found` - no such cart
- **Throws:** `no articles in cart <uuid>` - the cart is empty
- **Throws:** `article … is sold out`, `article … is only available … times`, `article … not found` - 409 (`sold_out`, `insufficient_stock`, `not_found`): an article can not be bought in its amount - with `stock: reserve`, before anything is written
- **Throws:** the code of the voucher (`voucher_exhausted`, …) - the voucher of the cart can not be redeemed anymore, with `stock: reserve` only (not paid yet)
- **Note:** Every article of the cart needs a tax rate and a currency, or the order fails.
- **Note:** Unlike `order/create` it records no `order.create` event - react to `payment.create` instead.
- **Note:** `options.stock`: `reserve` (the default) reduces the stock and refuses an article that can not be bought; `oversell` (paid already) reduces it, never refuses, marks the order `stock_oversold` and records `order.oversold`; `reserved`: the caller reduced it, `options.stock_change` is what it took. An order that fails gives its stock back. See [commerce.md](commerce.md#stock).
- **Note:** The voucher of the cart is redeemed for the order: before it is written while it is not paid yet, after it when it is paid already - the discount was charged, so it stays.
- **Note:** The buyer gets the mail `order_created` (and `setting.core.order.mail.notify` a copy), in the background - see [commerce.md](commerce.md#order-mails).

Example:

```ts
// the order of the cart of a member, e.g. at the checkout of an extension: the stock is reserved, then the cart
// is deleted
const order = await utility.hook["order/create-from-cart"](cart.uuid, {
    resource: "member",
    resource_uuid: cart.resource_uuid,
    status: "pending",
    source: "extension",
    invoice_street: "Hauptstraße",
    invoice_street_number: "12",
    invoice_postal_code: "10115",
    invoice_city: "Berlin",
    invoice_country_uuid: countryUuid
});
// → { uuid: "c90a…", reference_number: "c90a…", status: "pending", stock_change: [{ uuid: "b3e0…", amount: 2 }],
//     article: [{ name: "Hoodie", amount: 2, snapshot: { … }, … }],
//     total: { net: { price_sales: 98 }, gross: { price_sales: 116.62 }, tax: [ … ], amount: 2 }, … }
```

<a id="order-invoice-cancel"></a>

**`order/invoice/cancel`**

```ts
utility.hook["order/invoice/cancel"](
    invoiceUuid: ResourceUUID,
    options?: { created_by?: ResourceUUID | null }
): Promise<Invoice>
```

Cancels an invoice by its uuid: a second document with the next number takes it back, with every amount negative. The order can get a new invoice afterwards.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Invoice](types.md#invoice)
- **Returns:** The cancellation, an invoice of the type `cancellation`.
- **Throws:** `not_found` (404) - no such invoice
- **Throws:** `invoice_cancelled` (409) - it was cancelled already
- **Throws:** `invoice_is_cancellation` (409) - it is a cancellation itself
- **Note:** `order/cancel` does it for the order it cancels.
- **Note:** Records `order.invoice.cancel`.

<a id="order-invoice-create"></a>

**`order/invoice/create`**

```ts
utility.hook["order/invoice/create"](
    orderUuid: ResourceUUID,
    options?: { paid?: boolean; created_by?: ResourceUUID | null }
): Promise<Invoice>
```

Makes the invoice of the order `orderUuid`: takes the next number of the sequence of the invoices and keeps what the invoice says. `options.paid` marks it as paid; left out, it is told from the payments and the status of the order. See [commerce.md](commerce.md#invoices).

- **Types:** [ResourceUUID](types.md#resourceuuid), [Invoice](types.md#invoice)
- **Returns:** The invoice - its document is `order/invoice/get-pdf`.
- **Throws:** `not_found` (404) - no such order
- **Throws:** `invoice_exists` (409) - the order has one that was not cancelled
- **Throws:** `order_cancelled` (409)
- **Throws:** `invoice_seller_missing` (422) - no business writes the invoices, or it lacks the name, the address or the tax number; `data.missing` names them (`business` for the first)
- **Note:** Number and invoice are written in one transaction, so the sequence has no gaps.
- **Note:** Records `order.invoice.create`.

<a id="order-invoice-get-pdf"></a>

**`order/invoice/get-pdf`**

```ts
utility.hook["order/invoice/get-pdf"](
    invoiceUuid: ResourceUUID
): Promise<{ pdf: Buffer; name: string }>
```

Gives the document of an invoice or a cancellation as a PDF. It is rendered the first time it is asked for and kept, so it stays the same when the template changes.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Returns:** `{ pdf, name }` - the file as a buffer and a name for it, e.g. `2026-00042.pdf`.
- **Throws:** `not_found` (404) - no such invoice
- **Note:** It checks nobody: hand an invoice to its buyer only, as `@hubsome/order/download-invoice` does.

<a id="order-update"></a>

**`order/update`** - records `order.update`

```ts
utility.hook["order/update"](
    orderData: Order,
    articleArray: (ResourceUUID | Article)[]
): Promise<Order>
```

Saves an order, found by its `uuid`, replaces its lines and returns it. Article objects in `articleArray` keep their `amount`, `comment`, `price_sales` and discount in the snapshot of their line - for a line of an order those of its `snapshot`, unless it has an `amount` or `comment` of its own; the rest of the snapshot is taken from the article as it is now.

- **Types:** [Order](types.md#order), [ResourceUUID](types.md#resourceuuid), [Article](types.md#article)
- **Throws:** `article with uuid <uuid> not found` - an article does not exist, and it is no line of an order that is marked as `deleted`
- **Note:** It writes the whole order: a field left out is reset - `status` to `pending`, the addresses to empty, `reference_number` to a new uuid.
- **Note:** Known limitation: lines given as uuids are saved without a snapshot, and the order then fails to load. Give article objects.

Example:

```ts
// the shipment address of an order. it writes the whole order - a field left out is reset - and replaces its
// lines: give the lines as article objects, they keep amount, comment, price_sales and discount in their snapshot
const order = utility.hook["cache/get-resource-by-key"]<Order>("order", "uuid", orderUuid);
const updated = await utility.hook["order/update"](
    {
        ...order,
        shipment_street: "Torstraße",
        shipment_street_number: "5",
        shipment_postal_code: "10119",
        shipment_city: "Berlin",
        shipment_country_uuid: countryUuid
    },
    order.article
);
// → the order with the new address - its lines keep amount, comment, price_sales and discount, the rest of their snapshot
//   (name, tax rate, …) is taken from the articles as they are now
```

<a id="order-update-status"></a>

**`order/update-status`** - records `order.update`

```ts
utility.hook["order/update-status"](
    orderUuid: ResourceUUID,
    status: OrderStatus,
    options?: { updated_by?: ResourceUUID | null }
): Promise<Order>
```

Changes the status of the order `orderUuid` to `status` (`pending`, `confirmed`, `processing`, `shipped`, `delivered`, `closed` or `cancelled`) and sends the buyer the mail `order_updated`.

- **Types:** [ResourceUUID](types.md#resourceuuid), [OrderStatus](types.md#orderstatus), [Order](types.md#order)
- **Returns:** The order. One that has the status already is returned unchanged.
- **Throws:** `the status of an order is one of …` - an unknown status
- **Throws:** `order with uuid <uuid> not found` - no such order
- **Throws:** `a cancelled order keeps its status`
- **Note:** `cancelled` is `order/cancel`: the stock comes back, the mail is `order_cancelled`.
- **Note:** Records `order.update` with `data.change.status` (`from`, `to`).

Example:

```ts
// the parcel left - the buyer gets the mail order_updated. cancelled would be order/cancel
const order = await utility.hook["order/update-status"](orderUuid, "shipped", {
    updated_by: utility.session.getIssuer().uuid
});
// → { uuid: "c90a…", reference_number: "SHOP-00042", status: "shipped", … }
```

### Payments

The fields, the API and the events of payments are in [resources.md](resources.md#payments).

<a id="payment-create"></a>

**`payment/create`** - records `payment.create`

```ts
utility.hook["payment/create"](
    orderUuid: ResourceUUID,
    paymentData: PaymentInsert
): Promise<Payment>
```

Creates a payment of the order `orderUuid` and returns it. `paymentData` holds `payment_method_uuid`, `amount` and `config` - for PayPal and Stripe the `order_id`, `payer_id` and `payment_id` of the provider.

- **Types:** [ResourceUUID](types.md#resourceuuid), [PaymentInsert](types.md#paymentinsert), [Payment](types.md#payment)
- **Note:** The order is not checked.

Example:

```ts
// the payment of an order, once the provider confirmed it - the ids of the provider go into config. the order is
// not checked
const order = utility.hook["cache/get-resource-by-key"]<Order>("order", "uuid", orderUuid);
const payment = await utility.hook["payment/create"](order.uuid, {
    payment_method_uuid: paymentMethodUuid,
    amount: order.total.gross.price_sales,
    config: { order_id: providerOrderId, payer_id: providerPayerId, payment_id: providerPaymentId }
});
// → { uuid: "18bd…", amount: 116.62, config: { order_id: "5O190127…", payer_id: "QYR5…", payment_id: "8MC5…" },
//     payment_method: { type: "paypal", code: "paypal_default", … }, … }
```

<a id="payment-delete"></a>

**`payment/delete`**

```ts
utility.hook["payment/delete"](): Promise<void>
```

Does nothing yet.

Example:

```ts
// does nothing yet - a payment stays with its order
await utility.hook["payment/delete"]();
// → nothing
```

<a id="payment-update"></a>

**`payment/update`**

```ts
utility.hook["payment/update"](): Promise<void>
```

Does nothing yet.

Example:

```ts
// does nothing yet - a payment is not changed after it was made
await utility.hook["payment/update"]();
// → nothing
```

### Payment methods

The fields, the API and the events of payment methods are in [resources.md](resources.md#payment-methods).

<a id="payment-method-create"></a>

**`payment_method/create`** - records `payment_method.create`

```ts
utility.hook["payment_method/create"](
    paymentMethodData: PaymentMethodInsert
): Promise<PaymentMethod>
```

Creates a payment method from the fields given and returns it. `type` is `invoice`, `pre_payment`, `cash`, `paypal` or `stripe`; the method starts with the default `config` of its type - a `config` given here is ignored.

- **Types:** [PaymentMethodInsert](types.md#paymentmethodinsert), [PaymentMethod](types.md#paymentmethod)
- **Throws:** `invalid payment_method id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)
- **Throws:** `invalid payment_method type <type>; valid types are ...` - an unknown `type`
- **Note:** Set the credentials afterwards with `payment_method/update`, see [commerce.md](commerce.md#payment-methods).

Example:

```ts
// a Stripe method of the shop - it starts with the default config of its type (currency eur, no keys), the keys
// follow with payment_method/update
const method = await utility.hook["payment_method/create"]({
    type: "stripe",
    code: "stripe_shop",
    name: "Card",
    active: false
});
// → { uuid: "6e02…", type: "stripe", code: "stripe_shop", name: "Card", active: false,
//     config: { publishable_key: null, secret_key: null, webhook_secret: null, currency: "eur" }, business: null, … }
```

<a id="payment-method-delete"></a>

**`payment_method/delete`** - records `payment_method.delete`

```ts
utility.hook["payment_method/delete"](paymentMethodUuid: ResourceUUID): Promise<void>
```

Deletes a payment method by its uuid, together with the subscription plans of articles at it.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Throws:** `can not find payment method with uuid <uuid>` - no such method
- **Throws:** `the payment method is used by <n> payment(s) and <n> subscription(s) - deactivate it instead` - payments or subscriptions refer to it

Example:

```ts
// a method that payments or subscriptions refer to can not be deleted - it is switched off instead
try {
    await utility.hook["payment_method/delete"](paymentMethodUuid);
    // → nothing - the subscription plans of articles at the method are deleted with it
} catch (error) {
    // the payment method is used by 3 payment(s) and 0 subscription(s) - deactivate it instead
    console.log(error);
}
```

<a id="payment-method-paypal-cancel-subscription"></a>

**`payment_method/paypal/cancel-subscription`**

```ts
utility.hook["payment_method/paypal/cancel-subscription"](
    subscriptionId: string,
    reason: string,
    paymentMethodUuid?: ResourceUUID
): Promise<void>
```

Cancels a subscription at PayPal, with `reason` (up to 128 characters): no further payments, what was paid stays paid.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `invalid paypal subscription id` - not only letters, digits and dashes
- **Throws:** the error PayPal answers with
- **Note:** The subscription in hubsome is not changed - `subscription/cancel` cancels at the provider and in hubsome.

Example:

```ts
// cancels at PayPal only - the subscription in hubsome stays as it is; subscription/cancel does both
await utility.hook["payment_method/paypal/cancel-subscription"](
    paypalSubscriptionId,
    "Cancelled by the member in their account",
    paypalMethodUuid
);
// → nothing - no further payments, what was paid stays paid
```

<a id="payment-method-paypal-create-order"></a>

**`payment_method/paypal/create-order`**

```ts
utility.hook["payment_method/paypal/create-order"](
    cartUuid: ResourceUUID,
    paymentMethodUuid?: ResourceUUID
): Promise<string>
```

Creates an order at PayPal for the cart `cartUuid` - its gross total in EUR, every line with its tax - and returns the id of the PayPal order.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Note:** This is the order at PayPal, not in hubsome: the PayPal buttons of hubsome create that after the capture, see [commerce.md](commerce.md#paying-with-paypal).
- **Note:** The answer of PayPal is not checked: if PayPal refuses, it resolves to `undefined`. The description of the purchase at PayPal is a fixed English text.

Example:

```ts
// a button of your own: its createOrder asks an endpoint of the extension for the id of the PayPal order of the
// cart - the gross total in EUR, every line with its tax
const paypalOrderId = await utility.hook["payment_method/paypal/create-order"](cartUuid, paypalMethodUuid);
if (!paypalOrderId) {
    // PayPal refused - the hook does not throw then
    throw utility.status(502, "paypal_order_failed", "PayPal could not create the order");
}
// → "5O190127TN364715T" - the order at PayPal, not in hubsome
```

<a id="payment-method-paypal-create-plan"></a>

**`payment_method/paypal/create-plan`**

```ts
utility.hook["payment_method/paypal/create-plan"](
    articleUuid: ResourceUUID,
    options?: {
        payment_method_uuid?: ResourceUUID;
        interval_unit?: "DAY" | "WEEK" | "MONTH" | "YEAR";
        interval_count?: number;
        name?: string;
    }
): Promise<{
    product_id: string;
    plan_id: string;
    price: number;
    currency: string;
    interval_unit: string;
    interval_count: number;
}>
```

Creates a product and a billing plan at PayPal for the article `articleUuid`: its gross price in EUR, tax included, every period (one `MONTH` by default) until cancelled. Returns the ids and what the plan was created with.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `article <uuid> not found`
- **Throws:** `article <name> has no price` - its gross price is 0
- **Throws:** the error PayPal answers with, as `paypal POST <path> failed with <status>: ...`
- **Note:** The plan is not stored in hubsome, and a PayPal plan keeps its price for good. `subscription/ensure-plan` stores plans and creates a new one when the price changes.

Example:

```ts
// a yearly billing plan of an article - its gross price, tax included. nothing is stored in hubsome and the plan
// keeps its price for good: subscription/ensure-plan stores plans and is what subscriptions use
const plan = await utility.hook["payment_method/paypal/create-plan"](articleUuid, {
    payment_method_uuid: paypalMethodUuid,
    interval_unit: "YEAR",
    interval_count: 1,
    name: "Supporter membership"
});
// → { product_id: "PROD-5FD60555F23244316", plan_id: "P-2UF78835G6983425GLSM44MA", price: 59.5, currency: "EUR",
//     interval_unit: "YEAR", interval_count: 1 }
```

<a id="payment-method-paypal-get-access-token"></a>

**`payment_method/paypal/get-access-token`**

```ts
utility.hook["payment_method/paypal/get-access-token"](
    paymentMethodUuid?: ResourceUUID
): Promise<string>
```

Returns an access token of the PayPal API for the PayPal method `paymentMethodUuid`, or for the default one: the first method of type `paypal`, active or not.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `no default paypal method found` - none given and no PayPal method exists
- **Throws:** `requested payment method is of type <type>; must be of type paypal`
- **Note:** The answer of PayPal is not checked: with wrong credentials it resolves to `undefined`.

Example:

```ts
// a call of the PayPal API hubsome has no hook for - e.g. the details of a captured payment
const token = await utility.hook["payment_method/paypal/get-access-token"](paypalMethodUuid);
const response = await fetch("https://api-m.sandbox.paypal.com/v2/payments/captures/2GG279541U471931P", {
    headers: { Authorization: `Bearer ${token}` }
});
// → "A21AAF…" - the bearer token, valid for some hours at PayPal
```

<a id="payment-method-paypal-get-article-script-tag"></a>

**`payment_method/paypal/get-article-script-tag`**

```ts
utility.hook["payment_method/paypal/get-article-script-tag"](
    articleUuid: ResourceUUID,
    buttonQuerySelector: string
): string
```

Returns the HTML of a PayPal button that pays the article `articleUuid`: a container with the id `buttonQuerySelector` (a random one when empty) and the script that renders the button. What the `paypal` helper renders with `button_article`.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Note:** The page needs the SDK of `payment_method/paypal/get-script-tag` first. The button always uses the default PayPal method.
- **Note:** Each click adds one unit of the article to the cart `paypal` of the visitor, created if needed - see [commerce.md](commerce.md#paying-with-paypal).

Example:

```ts
// a "buy now" button of an article, below the SDK of payment_method/paypal/get-script-tag - every click adds one
// unit to the cart "paypal" of the visitor, created if needed
const html = [
    utility.hook["payment_method/paypal/get-script-tag"](),
    utility.hook["payment_method/paypal/get-article-script-tag"](articleUuid, "paypal-hoodie")
].join("\n");
// → '<div id="paypal-hoodie"></div><script>…</script>' (after the script tag of the SDK)
```

<a id="payment-method-paypal-get-cart-script-tag"></a>

**`payment_method/paypal/get-cart-script-tag`**

```ts
utility.hook["payment_method/paypal/get-cart-script-tag"](
    cartUuid: ResourceUUID,
    buttonQuerySelector: string
): string
```

Returns the HTML of a PayPal button that pays the cart `cartUuid`: a container with the id `buttonQuerySelector` (a random one when empty) and the script that renders the button. What the `paypal` helper renders with `button_cart`.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Note:** The page needs the SDK of `payment_method/paypal/get-script-tag` first. The button always uses the default PayPal method and pays only a cart of the visitor.

Example:

```ts
// the button that pays the whole cart of the visitor - an empty selector gets a random id
const html = [
    utility.hook["payment_method/paypal/get-script-tag"](),
    utility.hook["payment_method/paypal/get-cart-script-tag"](cartUuid, "")
].join("\n");
// → '<div id="…"></div><script>…</script>' (after the script tag of the SDK)
```

<a id="payment-method-paypal-get-order-confirmation"></a>

**`payment_method/paypal/get-order-confirmation`**

```ts
utility.hook["payment_method/paypal/get-order-confirmation"](
    paypalOrderId: string,
    paymentMethodUuid?: ResourceUUID
): Promise<Record<string, any>>
```

Captures the approved PayPal order `paypalOrderId` - this takes the money - and returns the answer of PayPal as it is, e.g. the shipping address in `purchase_units`.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Note:** The answer is not checked: a capture PayPal refuses resolves as well - look at its `status`.
- **Note:** It records nothing in hubsome, no order and no payment.

Example:

```ts
// once the buyer approved the order (onApprove of the button): capture it - this takes the money. the answer is
// not checked, so look at its status; no order and no payment are recorded in hubsome
const capture = await utility.hook["payment_method/paypal/get-order-confirmation"](paypalOrderId);
if (capture.status !== "COMPLETED") {
    throw utility.status(402, "paypal_capture_failed", "The payment was not completed");
}
const shipping = capture.purchase_units?.[0]?.shipping;
// → { id: "5O190127TN364715T", status: "COMPLETED", payer: { … }, purchase_units: [{ shipping: { name: { … },
//     address: { address_line_1: "Hauptstraße 1", postal_code: "10115", … } }, payments: { … } }], … }
```

<a id="payment-method-paypal-get-script-tag"></a>

**`payment_method/paypal/get-script-tag`**

```ts
utility.hook["payment_method/paypal/get-script-tag"](
    paymentMethodUuid?: ResourceUUID,
    options?: { intent?: "capture" | "subscription" }
): string
```

Returns the `<script>` tag that loads the PayPal SDK in EUR for the PayPal method `paymentMethodUuid` (default: the first PayPal method). `intent: "subscription"` loads the SDK for subscriptions instead of orders. What the `paypal` helper renders with `script`.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `the paypal payment method has no client id`

Example:

```ts
// the SDK for orders, once per page before the buttons - what {{paypal "script"}} renders
const script = utility.hook["payment_method/paypal/get-script-tag"]();
// → '<script src="https://www.paypal.com/sdk/js?client-id=AbC…&currency=EUR"></script>'

// the SDK for subscriptions, for a button of your own
const scriptSubscription = utility.hook["payment_method/paypal/get-script-tag"](paypalMethodUuid, { intent: "subscription" });
// → '<script src="https://www.paypal.com/sdk/js?client-id=AbC…&currency=EUR&vault=true&intent=subscription"></script>'
```

<a id="payment-method-paypal-get-subscription"></a>

**`payment_method/paypal/get-subscription`**

```ts
utility.hook["payment_method/paypal/get-subscription"](
    subscriptionId: string,
    paymentMethodUuid?: ResourceUUID
): Promise<Record<string, any>>
```

Returns a subscription as PayPal reports it: `id`, `status` (`APPROVAL_PENDING`, `APPROVED`, `ACTIVE`, `SUSPENDED`, `CANCELLED` or `EXPIRED`), `plan_id`, `custom_id` (what it was started with, the uuid of the subscription in hubsome), `billing_info`, `subscriber` and the rest as PayPal sends it.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `invalid paypal subscription id` - not only letters, digits and dashes
- **Throws:** the error PayPal answers with, e.g. for an unknown id
- **Note:** It changes nothing in hubsome - `subscription/sync` takes the state over.

Example:

```ts
// the listener of the subscription button gets the id at PayPal - check that it was started for this subscription
// before it counts
const paypalSubscription = await utility.hook["payment_method/paypal/get-subscription"](paypalSubscriptionId);
if (paypalSubscription.custom_id !== subscriptionUuid) {
    throw utility.status(409, "subscription_mismatch", "The subscription belongs to another order");
}
// → { id: "I-BW452GLLEP1G", status: "ACTIVE", plan_id: "P-2UF7…", custom_id: "77c2…",
//     billing_info: { next_billing_time: "2027-12-09T10:00:00Z", … }, subscriber: { email_address: … }, … }
```

<a id="payment-method-paypal-get-subscription-button-tag"></a>

**`payment_method/paypal/get-subscription-button-tag`**

```ts
utility.hook["payment_method/paypal/get-subscription-button-tag"](
    options: {
        plan_id: string;
        listener_attribute: string;
        custom_id?: string | null;
        query_selector?: string | null;
        error_text?: string | null;
        style?: Record<string, any> | null;
        payment_method_uuid?: ResourceUUID | null;
    }
): string
```

Returns the HTML of a PayPal subscription button for the plan `plan_id`. The runtime of hubsome loads the SDK for subscriptions and renders it; once approved, the PayPal id of the subscription is written to the input `subscription_id` and the listener of `listener_attribute` (an attribute built by the `on` helper) is triggered. What the `paypal` helper renders with `button_subscription`.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `a paypal subscription button needs a plan id`
- **Throws:** `a paypal subscription button needs a listener`
- **Note:** `custom_id` goes to PayPal with the subscription - give the uuid of the subscription in hubsome. `style` overrides the button style of the method, the label is `subscribe` by default.
- **Note:** The listener confirms the subscription with `subscription/confirm`, see [commerce.md](commerce.md#in-a-theme).

Example:

```ts
// the subscription button of a plan, as {{paypal "button_subscription"}} renders it - the runtime of hubsome loads
// the SDK. listener_attribute is what the `on` helper built for the listener that confirms the approval;
// custom_id is the uuid of the subscription in hubsome (the checkout of subscription/start)
const html = utility.hook["payment_method/paypal/get-subscription-button-tag"]({
    plan_id: planId,
    custom_id: subscriptionUuid,
    listener_attribute: listenerAttribute,
    query_selector: "subscribe-supporter",
    error_text: "PayPal could not be loaded.",
    style: { color: "blue", shape: "pill" }
});
// → '<div id="subscribe-supporter" class="paypal-subscription" data-paypal-subscription data-plan="P-2UF7…" …>
//     … <input type="hidden" name="subscription_id"> …</div>'
```

<a id="payment-method-paypal-verify-webhook"></a>

**`payment_method/paypal/verify-webhook`**

```ts
utility.hook["payment_method/paypal/verify-webhook"](
    request: {
        headers: Record<string, string | string[] | undefined>;
        body: string | Record<string, any>;
    },
    paymentMethodUuid?: ResourceUUID
): Promise<{
    id: string;
    event_type: string;
    resource: Record<string, any>;
    resource_type?: string;
    create_time?: string;
}>
```

Checks a webhook notification with PayPal itself and returns its event (`id`, `event_type`, `resource`). `headers` are the headers of the request, their names in lower case.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `the paypal payment method has no webhook id - ...` - the method has no `webhook_id`
- **Throws:** `paypal webhook not verified: <status>` - the notification is not genuine
- **Note:** hubsome checks the notifications at its own payment webhook already, see [commerce.md](commerce.md#the-payment-webhook).

Example:

```ts
// a route of an extension that takes notifications of PayPal itself - hubsome checks the ones of its own payment
// webhook already. the method needs the webhook_id of PayPal
utility.http.register("/paypal-notification", async request => {
    try {
        const event = await utility.hook["payment_method/paypal/verify-webhook"](
            { headers: request.headers, body: request.body },
            paypalMethodUuid
        );
        // → { id: "WH-2WR32451HC0233532-67976317FL4543714", event_type: "PAYMENT.CAPTURE.REFUNDED",
        //     resource_type: "refund", resource: { … }, create_time: "2026-12-09T10:00:00Z" }
        console.log(`paypal ${event.event_type} ${event.id}`);
        return { status: 200 };
    } catch {
        // not genuine
        return { status: 400 };
    }
});
```

<a id="payment-method-stripe-cancel-subscription"></a>

**`payment_method/stripe/cancel-subscription`**

```ts
utility.hook["payment_method/stripe/cancel-subscription"](
    subscriptionId: string,
    options?: { payment_method_uuid?: ResourceUUID | null; immediately?: boolean; reason?: string }
): Promise<void>
```

Cancels a subscription at Stripe at the end of the paid period, or right away with `immediately`. `reason` is kept at Stripe in the metadata of the subscription.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `invalid stripe subscription id` - not a `sub_...` id
- **Throws:** the error Stripe answers with
- **Note:** The subscription in hubsome is not changed - `subscription/cancel` cancels at the provider and in hubsome.

Example:

```ts
// cancels at Stripe at the end of the paid period - the subscription in hubsome stays as it is; subscription/cancel
// does both
await utility.hook["payment_method/stripe/cancel-subscription"](stripeSubscriptionId, {
    payment_method_uuid: stripeMethodUuid,
    reason: "Cancelled by the member in their account"
});
// → nothing - with `immediately: true` Stripe ends it right away
```

<a id="payment-method-stripe-create-checkout"></a>

**`payment_method/stripe/create-checkout`**

```ts
utility.hook["payment_method/stripe/create-checkout"](
    cartUuid: ResourceUUID,
    options: { success_url: string; cancel_url: string; payment_method_uuid?: ResourceUUID | null }
): Promise<{ id: string; url: string }>
```

Creates a Stripe Checkout for the cart `cartUuid` with the Stripe method `payment_method_uuid` or the first active one: each line at its gross price in the currency of the method, billing address required. The buyer comes back to `success_url` or `cancel_url`.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Returns:** `{ id, url }` - `url` is the page of Stripe to send the buyer to.
- **Throws:** `the cart is empty` - the cart has no lines or does not exist
- **Throws:** `no active stripe payment method` - none given and no active Stripe method
- **Throws:** the error Stripe answers with, as `stripe POST <path> failed with <status>: ...`
- **Note:** The order is created when Stripe reports the payment at the payment webhook, not on the way back - see [commerce.md](commerce.md#paying-with-stripe).

Example:

```ts
// pays the cart on the page of Stripe - the order is created when Stripe reports the payment at the payment
// webhook, not when the buyer comes back
const checkout = await utility.hook["payment_method/stripe/create-checkout"](cartUuid, {
    success_url: "https://example.com/shop/thanks",
    cancel_url: "https://example.com/shop/cart",
    payment_method_uuid: stripeMethodUuid
});
// → { id: "cs_test_a1B2c3…", url: "https://checkout.stripe.com/c/pay/cs_test_a1B2c3…" } - send the buyer to url
```

<a id="payment-method-stripe-create-price"></a>

**`payment_method/stripe/create-price`**

```ts
utility.hook["payment_method/stripe/create-price"](
    articleUuid: ResourceUUID,
    options?: {
        payment_method_uuid?: ResourceUUID | null;
        interval_unit?: SubscriptionInterval;
        interval_count?: number;
        name?: string;
    }
): Promise<{
    product_id: string;
    price_id: string;
    price: number;
    currency: string;
    interval_unit: SubscriptionInterval;
    interval_count: number;
}>
```

Creates a product and a recurring price at Stripe for the article `articleUuid`: its gross price, tax included, in the currency of the method, every period (one `month` by default). Returns the ids and what the price was created with.

- **Types:** [ResourceUUID](types.md#resourceuuid), [SubscriptionInterval](types.md#subscriptioninterval)
- **Throws:** `article <uuid> not found`
- **Throws:** `article <name> has no price` - its gross price is 0
- **Throws:** the error Stripe answers with
- **Note:** The price is not stored in hubsome, and a Stripe price keeps its amount for good. `subscription/ensure-plan` stores prices and creates a new one when the price of the article changes.

Example:

```ts
// a monthly price of an article at Stripe - nothing is stored in hubsome and the price keeps its amount for good:
// subscription/ensure-plan stores prices and is what subscriptions use
const price = await utility.hook["payment_method/stripe/create-price"](articleUuid, {
    payment_method_uuid: stripeMethodUuid,
    interval_unit: "month",
    interval_count: 1,
    name: "Supporter membership"
});
// → { product_id: "prod_PbX8…", price_id: "price_1OkR…", price: 5.95, currency: "eur", interval_unit: "month",
//     interval_count: 1 }
```

<a id="payment-method-stripe-create-subscription-checkout"></a>

**`payment_method/stripe/create-subscription-checkout`**

```ts
utility.hook["payment_method/stripe/create-subscription-checkout"](
    options: {
        price_id: string;
        reference: string;
        success_url: string;
        cancel_url: string;
        customer_email?: string | null;
        payment_method_uuid?: ResourceUUID | null;
    }
): Promise<{ id: string; url: string }>
```

Creates a Stripe Checkout for a subscription of the price `price_id` and returns its `id` and `url`. `reference`, the uuid of the subscription in hubsome, goes along with the checkout and the subscription so the payment webhook finds it; `customer_email` is prefilled.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** the error Stripe answers with
- **Note:** `subscription/start` does this, records the subscription and keeps the checkout - prefer it.

Example:

```ts
// the checkout of a subscription, the uuid of the subscription in hubsome as its reference - subscription/start
// does this, records the subscription and keeps the checkout: prefer it
const checkout = await utility.hook["payment_method/stripe/create-subscription-checkout"]({
    price_id: priceId,
    reference: subscriptionUuid,
    success_url: "https://example.com/account?subscription=success",
    cancel_url: "https://example.com/account?subscription=cancel",
    customer_email: "jane@example.com",
    payment_method_uuid: stripeMethodUuid
});
// → { id: "cs_test_b4C5d6…", url: "https://checkout.stripe.com/c/pay/cs_test_b4C5d6…" }
```

<a id="payment-method-stripe-get-checkout"></a>

**`payment_method/stripe/get-checkout`**

```ts
utility.hook["payment_method/stripe/get-checkout"](
    checkoutId: string,
    paymentMethodUuid?: ResourceUUID | null
): Promise<Record<string, any>>
```

Returns a Stripe Checkout as Stripe reports it, e.g. to find the subscription it created (`subscription`).

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `invalid stripe checkout id` - not a `cs_...` id
- **Throws:** the error Stripe answers with

Example:

```ts
// back from Stripe with ?checkout_id=… - was it paid, and which subscription did it create
const checkout = await utility.hook["payment_method/stripe/get-checkout"](checkoutId, stripeMethodUuid);
const paid = checkout.payment_status === "paid";
// → { id: "cs_test_b4C5d6…", status: "complete", payment_status: "paid", mode: "subscription",
//     subscription: "sub_1OkS…", customer: "cus_PbX9…", client_reference_id: "77c2…", … }
```

<a id="payment-method-stripe-get-subscription"></a>

**`payment_method/stripe/get-subscription`**

```ts
utility.hook["payment_method/stripe/get-subscription"](
    subscriptionId: string,
    paymentMethodUuid?: ResourceUUID | null
): Promise<Record<string, any>>
```

Returns a subscription as Stripe reports it: `id`, `status`, `customer`, `cancel_at_period_end`, `items`, `metadata` (`hubsome_subscription` is the uuid in hubsome) and the rest as Stripe sends it.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `invalid stripe subscription id` - not a `sub_...` id
- **Throws:** the error Stripe answers with
- **Note:** It changes nothing in hubsome - `subscription/sync` takes the state over.

Example:

```ts
// the subscription as Stripe has it - changes nothing in hubsome, subscription/sync takes the state over
const stripeSubscription = await utility.hook["payment_method/stripe/get-subscription"](stripeSubscriptionId);
const endsSoon = stripeSubscription.cancel_at_period_end === true;
// → { id: "sub_1OkS…", status: "active", customer: "cus_PbX9…", cancel_at_period_end: false,
//     items: { data: [{ price: { id: "price_1OkR…", … }, … }] }, metadata: { hubsome_subscription: "77c2…" }, … }
```

<a id="payment-method-stripe-verify-webhook"></a>

**`payment_method/stripe/verify-webhook`**

```ts
utility.hook["payment_method/stripe/verify-webhook"](
    request: { headers: Record<string, string | string[] | undefined>; body: string | Buffer },
    paymentMethodUuid?: ResourceUUID | null
): {
    id: string;
    type: string;
    created: number;
    livemode: boolean;
    data: {
        object: Record<string, any>;
        previous_attributes?: Record<string, any>;
    };
}
```

Checks the signature of a Stripe webhook notification (the header `stripe-signature`, the `webhook_secret` of the method) and returns its event. `body` has to be the exact bytes Stripe sent; the notification may be at most 5 minutes old.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `the stripe payment method has no webhook signing secret - ...` - the method has no `webhook_secret`
- **Throws:** `stripe webhook without signature` - the header is missing
- **Throws:** `stripe webhook with a malformed signature`
- **Throws:** `stripe webhook outside of the tolerated time` - older or newer than 5 minutes
- **Throws:** `stripe webhook not verified: signature mismatch` - the notification is not genuine
- **Note:** hubsome checks the notifications at its own payment webhook already, see [commerce.md](commerce.md#the-payment-webhook).

Example:

```ts
// a route of an extension that takes notifications of Stripe itself - hubsome checks the ones of its own payment
// webhook already. the body has to be the exact text Stripe sent, the method needs its webhook_secret
utility.http.register("/stripe-notification", request => {
    try {
        const event = utility.hook["payment_method/stripe/verify-webhook"](
            { headers: request.headers, body: request.body },
            stripeMethodUuid
        );
        // → { id: "evt_1OkT…", type: "charge.refunded", created: 1797328800, livemode: false,
        //     data: { object: { id: "ch_3OkT…", amount_refunded: 4900, … } } }
        console.log(`stripe ${event.type} ${event.id}`);
        return { status: 200 };
    } catch {
        // not genuine, or older than 5 minutes
        return { status: 400 };
    }
});
```

<a id="payment-method-update"></a>

**`payment_method/update`** - records `payment_method.update`

```ts
utility.hook["payment_method/update"](
    paymentMethodData: PaymentMethodUpdate
): Promise<PaymentMethod>
```

Saves a payment method, found by its `uuid`, and returns it. It writes the whole method: `type` and the full `config` are required, and a field left out is emptied (`active` turns `false`).

- **Types:** [PaymentMethodUpdate](types.md#paymentmethodupdate), [PaymentMethod](types.md#paymentmethod)
- **Throws:** `invalid payment_method id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)
- **Throws:** `invalid payment_method type <type>; valid types are ...` - an unknown `type`
- **Throws:** `invalid value <value> for <key>; valid options are ...` - a PayPal `button` style that does not exist
- **Throws:** `the publishable key of stripe starts with pk_test_ or pk_live_` - and the like for `secret_key` and `webhook_secret`
- **Throws:** `the publishable and the secret key of stripe have to be both test or both live keys`
- **Throws:** `invalid currency <currency>; a three letter iso code like eur` - Stripe without a valid `currency`
- **Note:** The secrets (`client_secret`, `secret_key`, `webhook_secret`) are given in plain text and stored encrypted. Give them every time: a secret left out is removed.

Example:

```ts
// the keys of the Stripe method, and it is switched on. it writes the whole method - the full config every time:
// a secret left out is removed. the secrets are given in plain text and stored encrypted
const method = await utility.hook["payment_method/update"]({
    uuid: paymentMethodUuid,
    type: "stripe",
    code: "stripe_shop",
    name: "Card",
    active: true,
    config: {
        publishable_key: process.env.STRIPE_PUBLISHABLE_KEY ?? null,
        secret_key: process.env.STRIPE_SECRET_KEY ?? null,
        webhook_secret: process.env.STRIPE_WEBHOOK_SECRET ?? null,
        currency: "eur"
    }
});
// → { uuid: "6e02…", type: "stripe", code: "stripe_shop", active: true, config: { publishable_key: "pk_live_…", … }, … }
```

### Subscriptions

The fields, the API and the events of subscriptions are in [resources.md](resources.md#subscriptions).

<a id="subscription-cancel"></a>

**`subscription/cancel`**

```ts
utility.hook["subscription/cancel"](
    subscriptionUuid: ResourceUUID,
    option?: { immediately?: boolean; reason?: string; updated_by?: string | null }
): Promise<Subscription>
```

Cancels a subscription at its provider and returns it: no further payments, status `cancelled`, usable until `paid_until`. With `immediately` it is `expired` at once and `paid_until` ends now at the latest; Stripe ends it right away, PayPal cancels it as usual.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Subscription](types.md#subscription)
- **Throws:** `subscription <uuid> not found`
- **Throws:** the error the provider answers with
- **Note:** A subscription that never reached the provider just expires. An `expired` one is returned unchanged, and a `cancelled` one is not cancelled at the provider again.

Example:

```ts
// the member cancels in their account: at the provider and in hubsome - usable until paid_until
const subscription = await utility.hook["subscription/cancel"](subscriptionUuid, {
    reason: "Cancelled by the member in their account",
    updated_by: memberUuid
});
// → { uuid: "77c2…", status: "cancelled", paid_until: 2027-01-09T10:00:00.000Z, … }
//   with `immediately: true`: status "expired", paid_until now at the latest
```

<a id="subscription-confirm"></a>

**`subscription/confirm`**

```ts
utility.hook["subscription/confirm"](
    subscriptionUuid: ResourceUUID,
    id?: string | null
): Promise<Subscription>
```

Takes over a subscription the subscriber just approved, without waiting for the webhook, and returns it. `id` is the subscription id of the PayPal button, or the checkout of Stripe - left out, the checkout `subscription/start` created.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Subscription](types.md#subscription)
- **Throws:** `subscription <uuid> not found`
- **Throws:** `nothing to confirm the subscription with` - no `id` and nothing stored
- **Throws:** `the checkout has no subscription (yet)` - Stripe has not created it yet
- **Throws:** `the subscription at the provider was not started for this subscription` - it carries another reference
- **Note:** It reads and saves the state with `subscription/sync`.

Example:

```ts
// the listener of the PayPal subscription button: the id at PayPal is in the input subscription_id - take the
// subscription over at once instead of waiting for the webhook
const paypalSubscriptionId = listener.getValueFromTarget<string>("subscription_id", target);
const subscription = await utility.hook["subscription/confirm"](subscriptionUuid, paypalSubscriptionId);
// with Stripe, the id is left out - the checkout subscription/start created is used
// → { uuid: "77c2…", status: "active", external_id: "I-BW452GLLEP1G", paid_until: 2027-01-09T10:00:00.000Z, … }
```

<a id="subscription-create"></a>

**`subscription/create`** - records `subscription.create`

```ts
utility.hook["subscription/create"](subscriptionData: SubscriptionInsert): Promise<Subscription>
```

Records a subscription as it is given, e.g. for an import, and returns it. It needs `payment_method_uuid`, `article_uuid`, `resource` and `resource_uuid`; `status` is `pending` unless given.

- **Types:** [SubscriptionInsert](types.md#subscriptioninsert), [Subscription](types.md#subscription)
- **Throws:** `invalid subscription status <status>; valid are ...`
- **Throws:** `a subscription needs a payment method, an article and a subscriber (resource and resource_uuid)`
- **Throws:** `subscription <external_id> exists already` - the payment method has a subscription with this `external_id`
- **Note:** Nothing happens at the provider - `subscription/start` starts a subscription for a subscriber.

Example:

```ts
// a plain record, e.g. when importing subscriptions of another system - nothing happens at the provider;
// subscription/start starts one for a subscriber
const subscription = await utility.hook["subscription/create"]({
    payment_method_uuid: stripeMethodUuid,
    article_uuid: articleUuid,
    resource: "member",
    resource_uuid: memberUuid,
    external_id: "sub_1OkS…",
    status: "active",
    paid_until: "2027-01-09T10:00:00.000Z",
    config: { customer_id: "cus_PbX9…" }
});
// → { uuid: "e8a1…", status: "active", external_id: "sub_1OkS…", article: { … }, payment_method: { … }, … }
```

<a id="subscription-delete"></a>

**`subscription/delete`** - records `subscription.delete`

```ts
utility.hook["subscription/delete"](subscriptionUuid: ResourceUUID): Promise<void>
```

Deletes the record of a subscription in hubsome.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Note:** The subscription at the provider stays - cancel it first with `subscription/cancel`. Its orders and payments stay as well.

Example:

```ts
// the record in hubsome only - cancel it at the provider first, its orders and payments stay
await utility.hook["subscription/cancel"](subscriptionUuid, { immediately: true });
await utility.hook["subscription/delete"](subscriptionUuid);
// → nothing
```

<a id="subscription-ensure-plan"></a>

**`subscription/ensure-plan`**

```ts
utility.hook["subscription/ensure-plan"](
    articleUuid: ResourceUUID,
    paymentMethodUuid: ResourceUUID,
    option?: {
        interval_unit?: SubscriptionInterval;
        interval_count?: number;
        name?: string;
        created_by?: string | null;
    }
): Promise<SubscriptionPlan>
```

Returns the plan (PayPal) or price (Stripe) a subscription of the article is created with at the payment method. It is created at the provider and stored on first use, and again when the gross price of the article, the interval (one month by default) or the account of the method changed.

- **Types:** [ResourceUUID](types.md#resourceuuid), [SubscriptionInterval](types.md#subscriptioninterval), [SubscriptionPlan](types.md#subscriptionplan)
- **Throws:** `payment method <uuid> not found`
- **Throws:** `payment method <name> of type <type> has no subscriptions and no webhook` - the method is not PayPal or Stripe
- **Throws:** `article <uuid> not found`
- **Throws:** `article <name> has no price` - its gross price is 0
- **Note:** See [commerce.md](commerce.md#plans).

Example:

```ts
// the plan (PayPal) or price (Stripe) of an article - created at the provider on first use, again when the gross
// price, the interval or the account of the method changed
const plan = await utility.hook["subscription/ensure-plan"](articleUuid, stripeMethodUuid, {
    interval_unit: "year",
    interval_count: 1
});
// → { uuid: "c0d4…", article_uuid: "b3e0…", payment_method_uuid: "1a7f…", external_id: "price_1OkR…",
//     product_id: "prod_PbX8…", price: 59.5, currency: "eur", interval_unit: "year", interval_count: 1, … }
```

<a id="subscription-get"></a>

**`subscription/get`**

```ts
utility.hook["subscription/get"](subscriptionUuid: ResourceUUID): Subscription | null
```

Returns the subscription `subscriptionUuid`, or `null` when there is none.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Subscription](types.md#subscription)

Example:

```ts
const subscription = utility.hook["subscription/get"](subscriptionUuid);
// usable while active, or cancelled with paid_until in the future
const usable = !!subscription && (subscription.status === "active"
    || (subscription.status === "cancelled" && !!subscription.paid_until && subscription.paid_until > new Date()));
// → { uuid: "77c2…", status: "active", paid_until: 2027-01-09T10:00:00.000Z, article: { uuid: "b3e0…",
//     name: "Supporter membership" }, payment_method: { uuid: "1a7f…", type: "stripe", … }, … } - or null
```

<a id="subscription-get-by-resource"></a>

**`subscription/get-by-resource`**

```ts
utility.hook["subscription/get-by-resource"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    articleUuid?: ResourceUUID | null
): Subscription[]
```

Returns the subscriptions of the subscriber `resource`, `resourceUuid`, newest first - only those of the article `articleUuid` when it is given.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [Subscription](types.md#subscription)

Example:

```ts
// the subscriptions of the signed in member to one article, newest first
const { resource, uuid } = utility.session.getIssuer();
const subscription = utility.hook["subscription/get-by-resource"](resource, uuid, articleUuid);
const pending = subscription.find(item => item.status === "pending");
// → [{ uuid: "77c2…", status: "pending", article_uuid: "b3e0…", resource: "member", … }, …]
```

<a id="subscription-start"></a>

**`subscription/start`**

```ts
utility.hook["subscription/start"](
    option: {
        article_uuid: ResourceUUID;
        payment_method_uuid: ResourceUUID;
        resource: ResourceIdentifier;
        resource_uuid: ResourceUUID;
        interval_unit?: SubscriptionInterval;
        interval_count?: number;
        name?: string;
        success_url?: string | null;
        cancel_url?: string | null;
        customer_email?: string | null;
        created_by?: string | null;
    }
): Promise<{
    subscription: Subscription;
    checkout: {
        provider: "paypal";
        plan_id: string;
        custom_id: string;
    } | { provider: "stripe"; id: string; url: string };
}>
```

Starts a subscription of the article `article_uuid` for the subscriber `resource`, `resource_uuid`: ensures the plan (`subscription/ensure-plan`), records the subscription as `pending` and returns it with the way the subscriber approves it.

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier), [SubscriptionInterval](types.md#subscriptioninterval), [Subscription](types.md#subscription)
- **Returns:** `{ subscription, checkout }`. `checkout` is `{ provider: "paypal", plan_id, custom_id }` for the PayPal subscription button, or `{ provider: "stripe", id, url }` - the page of Stripe to send the subscriber to.
- **Throws:** `payment method <uuid> not found`
- **Throws:** `payment method <name> is not active`
- **Throws:** `payment method <name> of type <type> has no subscriptions and no webhook` - the method is not PayPal or Stripe
- **Throws:** `a subscription with stripe needs a success_url and a cancel_url to come back to`
- **Throws:** the errors of `subscription/ensure-plan`
- **Note:** A `pending` subscription of the same subscriber, article and method that has not reached the provider yet is used again.
- **Note:** It turns `active` when the provider reports it at the payment webhook, or with `subscription/confirm`. See [commerce.md](commerce.md#subscriptions).

Example:

```ts
// the signed in member subscribes to an article - recorded as pending, active once the provider reports it
const { resource, uuid } = utility.session.getIssuer();
const { subscription, checkout } = await utility.hook["subscription/start"]({
    article_uuid: articleUuid,
    payment_method_uuid: stripeMethodUuid,
    resource,
    resource_uuid: uuid,
    interval_unit: "month",
    success_url: "https://example.com/account?subscription=success",
    cancel_url: "https://example.com/account?subscription=cancel",
    customer_email: "jane@example.com"
});
if (checkout.provider === "stripe") {
    // send the member to the page of Stripe
    listener.client.execute("location.assign", checkout.url);
}
// → { subscription: { uuid: "77c2…", status: "pending", article: { name: "Supporter membership", … }, … },
//     checkout: { provider: "stripe", id: "cs_test_b4C5d6…", url: "https://checkout.stripe.com/c/pay/…" } }
//   with PayPal: checkout: { provider: "paypal", plan_id: "P-2UF7…", custom_id: "77c2…" } for the subscription
//   button of payment_method/paypal/get-subscription-button-tag
```

<a id="subscription-sync"></a>

**`subscription/sync`**

```ts
utility.hook["subscription/sync"](
    subscriptionUuid: ResourceUUID,
    externalId?: string | null
): Promise<Subscription>
```

Reads the current state of the subscription from its provider and saves it: status, `paid_until`, the id at the provider (`externalId` when given), the plan and the customer. Returns the subscription.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Subscription](types.md#subscription)
- **Throws:** `subscription <uuid> not found`
- **Throws:** `subscription <uuid> has no id at the provider yet` - no `externalId` given and none stored
- **Throws:** `subscription <id> belongs to another subscription of hubsome`
- **Note:** `paid_until` is never shortened: when a provider stops reporting it (PayPal, after a cancel), the paid period is kept.

Example:

```ts
// reads the state from the provider anew - e.g. after a support case, or to link a subscription that exists at
// the provider by its id
const subscription = await utility.hook["subscription/sync"](subscriptionUuid, "sub_1OkS…");
// → { uuid: "77c2…", status: "active", external_id: "sub_1OkS…", paid_until: 2027-01-09T10:00:00.000Z,
//     config: { plan_id: "price_1OkR…", customer_id: "cus_PbX9…", … }, … }
```

<a id="subscription-update"></a>

**`subscription/update`** - records `subscription.update`

```ts
utility.hook["subscription/update"](subscriptionData: SubscriptionUpdate): Promise<Subscription>
```

Saves the fields given of a subscription (`external_id`, `status`, `paid_until`, `config`), found by its `uuid`, and returns it. Fields left out keep their value.

- **Partial:** Changes only what is given - a property left out keeps its value. Unlike the update hooks, which write the whole item, the item need not be read first.
- **Types:** [SubscriptionUpdate](types.md#subscriptionupdate), [Subscription](types.md#subscription)
- **Throws:** `subscription <uuid> not found`
- **Throws:** `invalid subscription status <status>; valid are ...`
- **Note:** It does not reach the provider - `subscription/cancel` ends a subscription there. The next notification of the provider takes its state over again.

Example:

```ts
// only the fields given are saved, the others keep their value - config is replaced as a whole. it does not
// reach the provider: its next notification takes the state over again
const current = utility.hook["subscription/get"](subscriptionUuid)!;
const subscription = await utility.hook["subscription/update"]({
    uuid: subscriptionUuid,
    paid_until: "2027-02-09T10:00:00.000Z",
    config: { ...(current.config ?? {}), note: "One month free after the outage" }
});
// → { uuid: "77c2…", status: "active", paid_until: 2027-02-09T10:00:00.000Z, config: { plan_id: …, note: … }, … }
```

### Vouchers

The fields, the API and the events of vouchers are in [resources.md](resources.md#vouchers).

<a id="voucher-calculate"></a>

**`voucher/calculate`**

```ts
utility.hook["voucher/calculate"](
    voucher: Pick<Voucher, "type" | "value"> & Partial<Pick<Voucher, "duration">>,
    amount: number,
    options?: VoucherCalculateOptions
): number

interface VoucherCalculateOptions {
    recurring?: boolean;
}
```

Returns what is left of `amount` once the voucher is applied: `percentage` takes `value` percent off, `fixed` takes `value` off, `free` leaves 0. Never below 0, rounded to cents (half a cent up: 50 % of 2.01 is 1.01). With `{ recurring: true }` - a later payment of a subscription - a voucher of the `duration` `once` leaves the amount as it is.

- **Types:** [Voucher](types.md#voucher)
- **Throws:** `invalid voucher type <type>` - not `percentage`, `fixed` or `free`

Example:

```ts
// the price with the voucher - hubsome applies no discount by itself
const { voucher } = await utility.hook["voucher/validate"]("WINTER20", { article_uuid: articleUuid });
const price = utility.hook["voucher/calculate"](voucher, 49);
// → 39.2 - percentage 20 of 49. fixed 10 would leave 39, free leaves 0; never below 0, rounded to cents
```

<a id="voucher-create"></a>

**`voucher/create`** - records `voucher.create`

```ts
utility.hook["voucher/create"](voucherData: VoucherInsert): Promise<Voucher>
```

Creates a voucher from the fields given and returns it with its articles. `article` lists the uuids of the articles it applies to - empty or left out for every article. The code is stored without the blanks around it; the `value` of a `free` voucher is 0.

- **Types:** [VoucherInsert](types.md#voucherinsert), [Voucher](types.md#voucher)
- **Throws:** `a voucher needs a code`
- **Throws:** `invalid voucher type <type> - valid are percentage, fixed, free`
- **Throws:** `invalid voucher duration <duration> - valid are forever, once`
- **Throws:** `invalid voucher usage limit <limit> - ...` - not a whole number from 1
- **Throws:** `voucher code <code> exists already` - regardless of case

Example:

```ts
// 20 percent off two articles, for the first 100 redemptions in December
const voucher = await utility.hook["voucher/create"]({
    code: "WINTER20",
    type: "percentage",
    value: 20,
    description: "Newsletter December",
    active: true,
    usage_limit: 100,
    duration: "once",
    article: [articleUuid, "0f6d2a9e-5b8c-4c1d-a7e3-2b9f8c4d6e10"],
    start_at: "2026-12-01T00:00:00.000Z",
    end_at: "2026-12-31T23:59:59.000Z"
});
// → { uuid: "f2b9…", code: "WINTER20", type: "percentage", value: 20, usage_limit: 100,
//     article: [{ uuid: "b3e0…", name: "Hoodie", … }, …], … }
```

<a id="voucher-delete"></a>

**`voucher/delete`** - records `voucher.delete`

```ts
utility.hook["voucher/delete"](voucherUuid: ResourceUUID): Promise<void>
```

Deletes a voucher by its uuid, with its links to articles and promotions.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Note:** Its redemptions stay - they record what an owner was granted.

Example:

```ts
// its redemptions stay - set `active: false` with voucher/update instead to keep it in the backend
await utility.hook["voucher/delete"](voucherUuid);
// → nothing
```

<a id="voucher-get"></a>

**`voucher/get`**

```ts
utility.hook["voucher/get"](voucherUuid: ResourceUUID): Promise<Voucher | null>
```

Returns the voucher `voucherUuid` with its articles, its `usage_count` and its latest redemptions, or `null` when there is none.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Voucher](types.md#voucher)

Example:

```ts
const voucher = await utility.hook["voucher/get"](voucherUuid);
// → { uuid: "f2b9…", code: "WINTER20", usage_limit: 100, usage_count: 37, article: [ … ],
//     redemption: [{ resource: "member", resource_uuid: "4c8e…", order_uuid: "a91d…", created_at: … }, …], … }
//   or null
```

<a id="voucher-get-redemptions"></a>

**`voucher/get-redemptions`**

```ts
utility.hook["voucher/get-redemptions"](
    target: ResourceUUID | { resource: string; resource_uuid: ResourceUUID }
): Promise<VoucherRedemption[]>
```

Returns the redemptions of the voucher `target`, or, with an owner `{ resource, resource_uuid }`, every redemption of that owner - the newest first.

- **Types:** [ResourceUUID](types.md#resourceuuid), [VoucherRedemption](types.md#voucherredemption)

Example:

```ts
// the redemptions of a voucher
const ofVoucher = await utility.hook["voucher/get-redemptions"](voucherUuid);
// the codes a member has redeemed, of every voucher
const ofMember = await utility.hook["voucher/get-redemptions"]({ resource: "member", resource_uuid: memberUuid });
// → [{ uuid: "6d3a…", voucher_uuid: "f2b9…", resource: "member", resource_uuid: "4c8e…", order_uuid: "a91d…",
//     created_at: … }, …] - the newest first
```

<a id="voucher-list"></a>

**`voucher/list`**

```ts
utility.hook["voucher/list"](): Promise<(Voucher & { usage_count: number })[]>
```

Returns every voucher with how often it was redeemed (`usage_count`), the newest first.

- **Types:** [Voucher](types.md#voucher)

Example:

```ts
// the vouchers that are used up
const voucher = await utility.hook["voucher/list"]();
const exhausted = voucher.filter(item => item.usage_limit !== null && item.usage_count >= item.usage_limit);
// → [{ uuid: "f2b9…", code: "WINTER20", usage_count: 37, … }, …] - the newest first
```

<a id="voucher-redeem"></a>

**`voucher/redeem`** - records `voucher.redeem`

```ts
utility.hook["voucher/redeem"](
    code: string,
    options: {
        resource: string;
        resource_uuid: ResourceUUID;
        article_uuid?: ResourceUUID | null;
        order_uuid?: ResourceUUID | null;
        created_by?: ResourceUUID | null;
    }
): Promise<VoucherRedemption>
```

Redeems `code` for the owner `resource`, `resource_uuid`: validates it like `voucher/validate` and records the redemption, with `order_uuid` when given. Returns the redemption.

- **Types:** [ResourceUUID](types.md#resourceuuid), [VoucherRedemption](types.md#voucherredemption)
- **Throws:** the codes of `voucher/validate`
- **Throws:** `voucher_exhausted` - another redemption took the last use at the same moment
- **Note:** It records the event `voucher.redeem` with `resource`, `resource_uuid` and `order_uuid` in its data.
- **Note:** It applies no discount - compute the price with `voucher/calculate`.

Example:

```ts
// once the member paid: record the use with the order - validated again, so the usage limit holds even when two
// redeem the last use at the same moment
const redemption = await utility.hook["voucher/redeem"](code, {
    resource: "member",
    resource_uuid: memberUuid,
    article_uuid: articleUuid,
    order_uuid: orderUuid
});
// → { uuid: "6d3a…", voucher_uuid: "f2b9…", resource: "member", resource_uuid: "4c8e…", order_uuid: "a91d…", … }
```

<a id="voucher-update"></a>

**`voucher/update`** - records `voucher.update`

```ts
utility.hook["voucher/update"](voucherData: VoucherUpdate): Promise<Voucher>
```

Saves the fields given of a voucher, found by its `uuid`, and returns it. Fields left out keep their value; `article` replaces its articles (empty or `null`: every article).

- **Partial:** Changes only what is given - a property left out keeps its value. Unlike the update hooks, which write the whole item, the item need not be read first.
- **Types:** [VoucherUpdate](types.md#voucherupdate), [Voucher](types.md#voucher)
- **Throws:** `voucher <uuid> not found`
- **Throws:** `voucher code <code> exists already` - another voucher has the code, regardless of case
- **Throws:** the checks of type, duration and usage limit of `voucher/create`

Example:

```ts
// only the fields given are saved, the others keep their value - here: longer, and for every article
const voucher = await utility.hook["voucher/update"]({
    uuid: voucherUuid,
    end_at: "2027-01-15T23:59:59.000Z",
    article: []
});
// → { uuid: "f2b9…", code: "WINTER20", end_at: …, article: null, … }
```

<a id="voucher-validate"></a>

**`voucher/validate`**

```ts
utility.hook["voucher/validate"](
    code: string,
    options?: {
        article_uuid?: ResourceUUID | null;
        resource?: string | null;
        resource_uuid?: ResourceUUID | null;
    }
): Promise<VoucherValidation>
```

Checks whether `code` can be redeemed now: the voucher exists (regardless of case), is active, inside its period and below its usage limit, applies to the article `article_uuid` and was not redeemed by the owner `resource`, `resource_uuid` yet. It changes nothing.

- **Types:** [ResourceUUID](types.md#resourceuuid), [VoucherValidation](types.md#vouchervalidation)
- **Returns:** `{ voucher, usage_count, usage_left }` - `usage_left` is `null` without a limit.
- **Throws:** `voucher_not_found` - no voucher has this code
- **Throws:** `voucher_inactive` - it is not active
- **Throws:** `voucher_not_started` - its period has not begun
- **Throws:** `voucher_expired` - its period is over
- **Throws:** `voucher_article_mismatch` - it does not apply to the article
- **Throws:** `voucher_exhausted` - its usage limit is reached
- **Throws:** `voucher_already_redeemed` - the owner redeemed it before

Example:

```ts
// a voucher field of a theme: may the signed in member use the code for this article - it changes nothing. a code
// that can not be used throws its reason as a string, e.g. "voucher_expired", for a message of your own
const { resource, uuid } = utility.session.getIssuer();
try {
    const { voucher, usage_left } = await utility.hook["voucher/validate"](code, {
        article_uuid: articleUuid,
        resource,
        resource_uuid: uuid
    });
    // → { voucher: { code: "WINTER20", type: "percentage", value: 20, … }, usage_count: 37, usage_left: 63 }
    void voucher;
    void usage_left;
} catch (reason) {
    // "voucher_not_found", "voucher_inactive", "voucher_not_started", "voucher_expired",
    // "voucher_article_mismatch", "voucher_exhausted" or "voucher_already_redeemed"
    throw utility.status(422, String(reason), utility.locale.translate("Der Gutschein kann nicht eingelöst werden"));
}
```

### Promotions

The fields, the API and the events of promotions are in [resources.md](resources.md#promotions).

<a id="promotion-create"></a>

**`promotion/create`** - records `promotion.create`

```ts
utility.hook["promotion/create"](promotionData: PromotionInsert): Promise<Promotion>
```

Creates a promotion from the fields given and returns it. `title` is required.

- **Types:** [PromotionInsert](types.md#promotioninsert), [Promotion](types.md#promotion)
- **Throws:** `missing key title` - no `title` given
- **Note:** The linked `article`, `tag` and `voucher` and the values of custom fields are not saved here - set them with `promotion/update`.

Example:

```ts
// a promotion of the summer - the articles, tags and vouchers are linked afterwards with promotion/update
const promotion = await utility.hook["promotion/create"]({
    title: "Summer sale",
    start_at: new Date("2027-06-01T00:00:00.000Z"),
    end_at: new Date("2027-08-31T23:59:59.000Z"),
    published: true
});
// → { uuid: "a51f…", title: "Summer sale", start_at: …, end_at: …, published: true, article: null, voucher: null, … }
```

<a id="promotion-delete"></a>

**`promotion/delete`** - records `promotion.delete`

```ts
utility.hook["promotion/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a promotion by its uuid, together with its media files.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item

Example:

```ts
// the promotion is gone with its media files - the articles stay
await utility.hook["promotion/delete"](promotionUuid);
// → nothing
```

<a id="promotion-update"></a>

**`promotion/update`** - records `promotion.update`

```ts
utility.hook["promotion/update"](promotionData: PromotionUpdate): Promise<Promotion>
```

Saves a promotion, found by its `uuid`, and returns it. It writes the whole promotion: a field left out is emptied (`published` turns `false`), and the lists `article`, `tag` and `voucher` replace the linked items - a list left out removes them.

- **Types:** [PromotionUpdate](types.md#promotionupdate), [Promotion](types.md#promotion)
- **Throws:** `missing title` - no `title` given
- **Note:** Values of custom fields are saved for the codes given only.

Example:

```ts
// the articles and the tag of the promotion. it writes the whole promotion - a field left out is emptied
// (published turns false), and a list left out unlinks its items
const promotion = utility.hook["cache/get-resource-by-key"]<Promotion>("promotion", "uuid", promotionUuid);
const updated = await utility.hook["promotion/update"]({
    uuid: promotion.uuid,
    title: promotion.title,
    description: promotion.description,
    disclaimer: promotion.disclaimer,
    start_at: promotion.start_at,
    end_at: promotion.end_at,
    published_at: promotion.published_at,
    published: promotion.published,
    article: [articleUuid, articleOtherUuid],
    tag: [tagUuid]
});
// → { uuid: "a51f…", title: "Summer sale", article: [{ name: "Hoodie", … }, { name: "Cap", … }], … }
```

### Tax rates

The fields, the API and the events of tax rates are in [resources.md](resources.md#tax-rates).

<a id="tax-rate-create"></a>

**`tax_rate/create`** - records `tax_rate.create`

```ts
utility.hook["tax_rate/create"](taxRateData: TaxRateInsert): Promise<TaxRate>
```

Creates an item of [Tax rates](resources.md#tax-rates) from the fields given and returns it.

- **Types:** [TaxRateInsert](types.md#taxrateinsert), [TaxRate](types.md#taxrate)

Example:

```ts
// a rate in percent - hubsome brings Tax free (0), Reduced (7) and Standard (19)
const taxRate = await utility.hook["tax_rate/create"]({ name: "Austria standard", rate: 20 });
// → { uuid: "d7a3…", name: "Austria standard", rate: 20, … }
```

<a id="tax-rate-delete"></a>

**`tax_rate/delete`** - records `tax_rate.delete`

```ts
utility.hook["tax_rate/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a tax rate by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Note:** Nothing checks whether articles use it: they are left without a tax rate, and a cart with such an article fails to load.

Example:

```ts
// nothing checks the articles - move them to another rate first, an article without a tax rate breaks the carts
// it is in
const article = utility.hook["cache/get-resource"]<Article>("article") ?? [];
if (article.some(item => item.tax_rate_uuid === taxRateUuid)) {
    throw "the tax rate is still used by articles";
}
await utility.hook["tax_rate/delete"](taxRateUuid);
// → nothing
```

<a id="tax-rate-update"></a>

**`tax_rate/update`** - records `tax_rate.update`

```ts
utility.hook["tax_rate/update"](taxRateData: TaxRateUpdate): Promise<TaxRate>
```

Saves a tax rate, found by its `uuid`, and returns it. It writes the whole tax rate: give `name` and `rate`. The articles with this rate take the new rate over.

- **Types:** [TaxRateUpdate](types.md#taxrateupdate), [TaxRate](types.md#taxrate)

Example:

```ts
// a changed rate - give name and rate, the articles with this rate take the new one over
const taxRate = await utility.hook["tax_rate/update"]({ uuid: taxRateUuid, name: "Reduced", rate: 5 });
// → { uuid: "3b9e…", name: "Reduced", rate: 5, … }
```

### Units

The fields, the API and the events of units are in [resources.md](resources.md#units).

<a id="unit-create"></a>

**`unit/create`** - records `unit.create`

```ts
utility.hook["unit/create"](unitData: UnitInsert): Promise<Unit>
```

Creates an item of [Units](resources.md#units) from the fields given and returns it.

- **Types:** [UnitInsert](types.md#unitinsert), [Unit](types.md#unit)

Example:

```ts
// a unit of an article - type is free text, e.g. Weight, Quantity or Volume. hubsome brings Kilogram, Piece and Liter
const unit = await utility.hook["unit/create"]({ type: "Weight", name: "Gram", symbol: "g" });
// → { uuid: "f20c…", type: "Weight", name: "Gram", symbol: "g", … }
```

<a id="unit-delete"></a>

**`unit/delete`** - records `unit.delete`

```ts
utility.hook["unit/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a unit by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Note:** Nothing checks whether articles use it: they are left without a unit.

Example:

```ts
// nothing checks the articles: they are left without a unit
await utility.hook["unit/delete"](unitUuid);
// → nothing
```

<a id="unit-update"></a>

**`unit/update`** - records `unit.update`

```ts
utility.hook["unit/update"](unitData: UnitUpdate): Promise<Unit>
```

Saves a unit, found by its `uuid`, and returns it. It writes the whole unit: give `type`, `name` and `symbol`.

- **Types:** [UnitUpdate](types.md#unitupdate), [Unit](types.md#unit)

Example:

```ts
// it writes the whole unit - give type, name and symbol
const unit = await utility.hook["unit/update"]({ uuid: unitUuid, type: "Menge", name: "Stück", symbol: "Stk." });
// → { uuid: "91ae…", type: "Menge", name: "Stück", symbol: "Stk.", … }
```

### Countries

The fields, the API and the events of countries are in [resources.md](resources.md#countries).

<a id="country-create"></a>

**`country/create`** - records `country.create`

```ts
utility.hook["country/create"](
    countryData: CountryInsert,
    options?: { cache_rebuild?: boolean }
): Promise<Country | void>
```

Creates a country from the fields given and returns it. `continent` is one of `Europe`, `Asia`, `North America`, `South America`, `Australia`, `Africa`, `Antarctica`.

- **Types:** [CountryInsert](types.md#countryinsert), [Country](types.md#country)
- **Returns:** The country - nothing with `cache_rebuild: false`.
- **Throws:** `invalid continent provided` - `continent` is not one of the names above
- **Note:** With `cache_rebuild: false` (for creating many in a row) the new country is not served until hubsome loads its countries again, at the latest at its next start.

Example:

```ts
// a country hubsome does not bring - continent is one of Europe, Asia, North America, South America,
// Australia, Africa, Antarctica. the iso codes are in lower case, like the ones hubsome brings
const country = await utility.hook["country/create"]({
    name: "Liechtenstein",
    language: "German",
    continent: "Europe",
    locale: "de",
    iso_code_a2: "li",
    iso_code_a3: "lie",
    currency_uuid: currencyUuid
});
// → { uuid: "2c64…", name: "Liechtenstein", iso_code_a2: "li", currency: { iso_code: "CHF", … }, … } - nothing
//   with { cache_rebuild: false }
```

<a id="country-delete"></a>

**`country/delete`** - records `country.delete`

```ts
utility.hook["country/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a country by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Note:** Nothing checks whether businesses or orders use it. If it is the country of the business of the brand, every cart fails to load until the business gets another country.

Example:

```ts
// nothing checks businesses or orders - never delete the country of the business of the brand, every cart
// fails to load then
await utility.hook["country/delete"](countryUuid);
// → nothing
```

<a id="country-update"></a>

**`country/update`** - records `country.update`

```ts
utility.hook["country/update"](countryData: CountryUpdate): Promise<Country>
```

Saves a country, found by its `uuid`, and returns it. It writes the whole country: give every field - a `currency_uuid` left out is emptied.

- **Types:** [CountryUpdate](types.md#countryupdate), [Country](types.md#country)
- **Throws:** `invalid continent provided` - `continent` is not one of the names of `country/create`

Example:

```ts
// another currency for a country. it writes the whole country - give every field, a currency_uuid left out is
// emptied
const country = utility.hook["cache/get-resource-by-key"]<Country>("country", "uuid", countryUuid);
const updated = await utility.hook["country/update"]({
    uuid: country.uuid,
    name: country.name,
    language: country.language,
    continent: country.continent,
    locale: country.locale,
    iso_code_a2: country.iso_code_a2,
    iso_code_a3: country.iso_code_a3,
    currency_uuid: currencyUuid
});
// → { uuid: "2c64…", name: "Liechtenstein", currency: { iso_code: "CHF", … }, … }
```

### Currencies

The fields, the API and the events of currencies are in [resources.md](resources.md#currencies).

<a id="currency-create"></a>

**`currency/create`** - records `currency.create`

```ts
utility.hook["currency/create"](currencyData: CurrencyInsert): Promise<Currency>
```

Creates a currency and returns it. The name and the ISO code are trimmed, the code is stored in lower case.

- **Types:** [CurrencyInsert](types.md#currencyinsert), [Currency](types.md#currency)
- **Throws:** `the currency needs a name of at most 50 characters`
- **Throws:** `the ISO code of a currency has three letters, e.g. EUR`
- **Throws:** `the currency needs a symbol of at most 5 characters`
- **Throws:** `there is already a currency named …`, `there is already a currency with the ISO code …`

Example:

```ts
// the code after ISO 4217 - stored in lower case, as the formatting of prices takes it
const currency = await utility.hook["currency/create"]({ name: "Swiss franc", iso_code: "CHF", symbol: "CHF" });
// → { uuid: "…", name: "Swiss franc", iso_code: "chf", symbol: "CHF", … }
```

<a id="currency-delete"></a>

**`currency/delete`** - records `currency.delete`

```ts
utility.hook["currency/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a currency by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Throws:** `can not find the currency <uuid>`
- **Throws:** `the currency … is still used by … article(s) and … country(ies)` - remove it from them first

Example:

```ts
// refused while an article or a country uses the currency - move them to another one first
await utility.hook["currency/delete"](currencyUuid);
// → nothing
```

<a id="currency-update"></a>

**`currency/update`** - records `currency.update`

```ts
utility.hook["currency/update"](currencyData: CurrencyUpdate): Promise<Currency>
```

Saves a currency, found by its `uuid`, and returns it. Countries, articles and businesses in the cache are rebuilt with it.

- **Types:** [CurrencyUpdate](types.md#currencyupdate), [Currency](types.md#currency)
- **Throws:** `can not find the currency <uuid>`
- **Throws:** the checks of `currency/create`

Example:

```ts
const currency = await utility.hook["currency/update"]({
    uuid: currencyUuid,
    name: "US dollar",
    iso_code: "usd",
    symbol: "US$"
});
// → { uuid: "…", name: "US dollar", iso_code: "usd", symbol: "US$", … }
```

## Members and access

[Members](#members) · [Businesses](#businesses) · [Memberships](#memberships) · [Policies](#policies) · [Sessions](#sessions) · [Tokens](#tokens) · [Passkeys](#passkeys) · [Second factors](#second-factors) · [Password reset](#password-reset)

### Members

The fields, the API and the events of members are in [resources.md](resources.md#members).

<a id="member-create"></a>

**`member/create`** - records `member.create` (`<code>.create` for a resource on the member template)

```ts
utility.hook["member/create"](
    memberData: MemberInsert,
    resourceCode?: ResourceIdentifier
): Promise<MemberTemplate>
```

Creates a member from the fields given, or with `resourceCode` an item of a resource on the [member template](members.md#the-member-template), and returns it. A `password` is stored as a hash; `active` left out creates the member inactive.

- **Types:** [MemberInsert](types.md#memberinsert), [ResourceIdentifier](types.md#resourceidentifier), [MemberTemplate](types.md#membertemplate)

Example:

```ts
// a member an import or a form of an extension creates - active, so that it can sign in at once. without
// `password` it signs in with a link or code by mail
const member = await utility.hook["member/create"]({
    first_name: "Anna",
    last_name: "Schmidt",
    email: "anna.schmidt@example.com",
    password: "<a password of at least the minimum length>",
    gender_uuid: genderUuid,
    business_uuid: businessUuid,
    active: true
});
// → { uuid: "c7a2…", first_name: "Anna", last_name: "Schmidt", email: "anna.schmidt@example.com", active: true,
//     has_password: true, has_two_factor: false, business_uuid: "41d0…", _resource: "member", … }
```

<a id="member-delete"></a>

**`member/delete`** - records `member.delete` (`<code>.delete` for a resource on the member template)

```ts
utility.hook["member/delete"](
    uuid: ResourceUUID,
    resourceCode?: ResourceIdentifier,
    option?: MemberDeleteOption
): Promise<void>

type MemberDeleteOption = {
    issuer?: ResourceUUID | null;
    by?: "self" | "other";
    locale?: string | null;
    session_keep?: string | null;
};
```

Deletes a member by its uuid, or with `resourceCode` an item of a resource on the member template, with everything that belongs to it, in this order: the `check` of every handler of the extensions (`utility.member.onDelete`), which may refuse it before anything is changed; every subscription of the account, cancelled right away at its provider; the `delete` of every handler; what points at the account with `on_delete`; the member tokens of its apps and devices and its browser sessions; then the account with its passkeys, second factor and media files. `option` names who deletes it (`issuer`), whether the member deletes their own account (`by: "self"`) and the language of the request (`locale`) - all handed to the handlers - and a browser session that is not ended (`session_keep`), for a listener where the member deletes their own account and still has to answer the page.

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier)
- **Throws:** `member with uuid <uuid> not found` - no item of the resource has this uuid
- **Throws:** what a `check` or a `delete` of an extension throws, e.g. a `StatusError`
- **Throws:** an error of the payment provider when a subscription can not be cancelled - the account stays
- **Throws:** `still in use: …` (409 `in_use`) - a relation with `on_delete: restrict` points at the account

Example:

```ts
// the member goes with its passkeys, its second factor and its media files - an item of a resource on the
// member template (here: partner) is deleted with its code
await utility.hook["member/delete"](memberUuid);
await utility.hook["member/delete"]("8e3b1f04-6c2d-4a7e-9b15-0d4c2e8f6a37", "partner");
// → nothing
```

<a id="member-export"></a>

**`member/export`**

```ts
utility.hook["member/export"](
    uuid: ResourceUUID,
    resourceCode?: ResourceIdentifier | null
): Promise<MemberExport>
```

Gives everything the instance keeps of a member as one object (Art. 15 and 20 GDPR): the account with its fields and images, orders with their items, payments and invoices, subscriptions, redeemed vouchers, what the member created in the custom resources, the ways to sign in and the history of the account - and what the extensions add with `utility.member.onExport`. `resourceCode` names a resource on the member template.

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier), [MemberExport](types.md#memberexport)
- **Returns:** A `MemberExport`, ready for `JSON.stringify`.
- **Throws:** `member with uuid <uuid> not found`
- **Note:** Passwords, tokens and keys are left out.
- **Note:** It reads several tables - offer it a few times per hour and member, as `@hubsome/member/export` does.

<a id="member-update"></a>

**`member/update`** - records `member.update` (`<code>.update` for a resource on the member template)

```ts
utility.hook["member/update"](
    memberData: MemberUpdate,
    resourceCode?: ResourceIdentifier
): Promise<Member | MemberTemplate>
```

Saves a member, found by its `uuid`, or with `resourceCode` an item of a resource on the member template, and returns it. Every property is written: one left out is emptied and `active` left out switches the account off. Custom fields are saved only when `field` is given.

- **Types:** [MemberUpdate](types.md#memberupdate), [ResourceIdentifier](types.md#resourceidentifier), [Member](types.md#member), [MemberTemplate](types.md#membertemplate)
- **Note:** The password is not changed here; that is `shared/update-password`.

Example:

```ts
// every property is written: read the member first and pass all of it with the change - `active` left out would
// switch the account off. the password is not changed here (shared/update-password)
const member = utility.hook["cache/get-resource-by-key"]<Member>("member", "uuid", memberUuid);
const updated = await utility.hook["member/update"]({
    uuid: member.uuid,
    business_uuid: member.business_uuid,
    gender_uuid: member.gender_uuid,
    first_name: member.first_name,
    last_name: "Schmidt-Berger",
    email: member.email,
    slug: member.slug,
    page_uuid: member.page_uuid,
    sitemap_exclude: member.sitemap_exclude,
    active: member.active,
    // custom fields only when given - by their code
    field: [{ code: "phone", value: "+49 30 1234567" }]
});
// → { uuid: "c7a2…", first_name: "Anna", last_name: "Schmidt-Berger", active: true, field: [ … ], … }
```

### Businesses

The fields, the API and the events of businesses are in [resources.md](resources.md#businesses).

<a id="business-create"></a>

**`business/create`** - records `business.create`

```ts
utility.hook["business/create"](
    businessData: BusinessInsert,
    options?: { cache_rebuild?: boolean }
): Promise<Business | void>
```

Creates a business from the fields given and returns it. A `uuid` given is replaced by a new one.

- **Types:** [BusinessInsert](types.md#businessinsert), [Business](types.md#business)
- **Returns:** The business; nothing when `options.cache_rebuild` is `false`.
- **Note:** `cache_rebuild: false` is for creating many businesses at once: the new ones reach the templates, the backend and the other hooks only once hubsome reloads the businesses, at the latest after a restart.

Example:

```ts
// a business its members belong to - website, tags and custom fields are set afterwards with business/update
const business = await utility.hook["business/create"]({
    name: "Bäckerei Krume GmbH",
    alias: "Krume",
    slug: "krume",
    street: "Kastanienallee",
    street_number: "12",
    postal_code: "10435",
    city: "Berlin",
    country_uuid: countryUuid,
    reference_number: "K-1024",
    active: true
});
// → { uuid: "41d0…", name: "Bäckerei Krume GmbH", alias: "Krume", city: "Berlin", active: true,
//     _resource: "business", … }

// many at once: the cache is rebuilt once hubsome reloads the businesses - and nothing is returned
await utility.hook["business/create"]({ name: "Café Lindgren", active: true }, { cache_rebuild: false });
```

<a id="business-delete"></a>

**`business/delete`** - records `business.delete`

```ts
utility.hook["business/delete"](uuid: Business["uuid"]): Promise<void>
```

Deletes a business by its uuid, with its links to other items (e.g. its tags) and its media files.

- **Types:** [Business](types.md#business)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Note:** Its members stay and still name it in `business_uuid`.

Example:

```ts
// with its links (e.g. its tags) and its media files - its members stay and still name it in business_uuid
await utility.hook["business/delete"](businessUuid);
// → nothing
```

<a id="business-update"></a>

**`business/update`** - records `business.update`

```ts
utility.hook["business/update"](businessData: BusinessUpdate): Promise<Business>
```

Saves a business, found by its `uuid`, and returns it. Every property is written: one left out is emptied, `active` left out switches the business off, and `tag` left out removes its tags. Custom fields are saved only when `field` is given.

- **Types:** [BusinessUpdate](types.md#businessupdate), [Business](types.md#business)

Example:

```ts
// every property is written: read the business first and pass all of it with the change - `tag` left out
// removes its tags, `active` left out switches it off
const business = utility.hook["cache/get-resource-by-key"]<Business>("business", "uuid", businessUuid);
const updated = await utility.hook["business/update"]({
    uuid: business.uuid,
    name: business.name,
    alias: business.alias,
    slug: business.slug,
    page_uuid: business.page_uuid,
    sitemap_exclude: business.sitemap_exclude,
    street: business.street,
    street_number: business.street_number,
    postal_code: business.postal_code,
    city: business.city,
    country_uuid: business.country_uuid,
    reference_number: business.reference_number,
    website: "https://krume.example.com",
    active: business.active,
    tag: [...(business.tag ?? []).map(item => item.uuid), tagUuid]
});
// → { uuid: "41d0…", name: "Bäckerei Krume GmbH", website: "https://krume.example.com", tag: [{ … }, { … }], … }
```

### Memberships

The fields, the API and the events of memberships are in [resources.md](resources.md#memberships).

<a id="membership-create"></a>

**`membership/create`** - records `membership.create`

```ts
utility.hook["membership/create"](membershipData: MembershipInsert): Promise<Membership>
```

Creates an item of [Memberships](resources.md#memberships) from the fields given and returns it.

- **Types:** [MembershipInsert](types.md#membershipinsert), [Membership](types.md#membership)

Example:

```ts
// a level of membership policies can grant access to - the descriptions take the blocks of the editor or html
const membership = await utility.hook["membership/create"]({
    name: "Premium",
    description_external: "<p>All project templates, the video courses and a discount of 10 % in the shop.</p>",
    description_internal: "<p>Billed yearly, see the subscription of the article Premium.</p>"
});
// → { uuid: "e08f…", name: "Premium", description_external: [{ type: "html", … }],
//     description_external_html: "<p>All project templates, …</p>", _resource: "membership", … }
```

<a id="membership-delete"></a>

**`membership/delete`** - records `membership.delete`

```ts
utility.hook["membership/delete"](membershipUuid: ResourceUUID): Promise<void>
```

Deletes a membership by its uuid and removes it from the policies that list it.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Throws:** `can not find membership with uuid <uuid>` - no membership has this uuid

Example:

```ts
// the membership is removed from the policies that list it as well
await utility.hook["membership/delete"](membershipUuid);
// → nothing
```

<a id="membership-update"></a>

**`membership/update`** - records `membership.update`

```ts
utility.hook["membership/update"](membershipData: MembershipUpdate): Promise<Membership>
```

Saves the name and the descriptions of a membership, found by its `uuid`, and returns it. A description left out is emptied.

- **Types:** [MembershipUpdate](types.md#membershipupdate), [Membership](types.md#membership)
- **Throws:** `can not find membership with uuid <uuid>` - no membership has this uuid

Example:

```ts
// name and both descriptions - a description left out is emptied, so the internal one is passed on as it is
const membership = utility.hook["cache/get-resource-by-key"]<Membership>("membership", "uuid", membershipUuid);
const updated = await utility.hook["membership/update"]({
    uuid: membership.uuid,
    name: "Premium",
    description_external: "<p>All project templates, the video courses and a discount of 15 % in the shop.</p>",
    description_internal: membership.description_internal
});
// → { uuid: "e08f…", name: "Premium", description_external_html: "<p>… 15 % in the shop.</p>", … }
```

### Policies

The fields, the API and the events of policies are in [resources.md](resources.md#policies).

<a id="policy-create"></a>

**`policy/create`** - records `policy.create`

```ts
utility.hook["policy/create"](policyData: PolicyInsert): Promise<Policy>
```

Creates an item of [Policies](resources.md#policies) from the fields given and returns it.

- **Types:** [PolicyInsert](types.md#policyinsert), [Policy](types.md#policy)
- **Throws:** `invalid policy id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)

Example:

```ts
// a policy is created without its members, businesses and memberships - policy/update adds them
const policy = await utility.hook["policy/create"]({
    code: "premium",
    name: "Premium content",
    active: true
});
// → { uuid: "5b97…", code: "premium", name: "Premium content", active: true, item: null, _resource: "policy", … }
```

<a id="policy-delete"></a>

**`policy/delete`** - records `policy.delete`

```ts
utility.hook["policy/delete"](policyUuid: ResourceUUID): Promise<void>
```

Deletes an item of [Policies](resources.md#policies) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

Example:

```ts
await utility.hook["policy/delete"](policyUuid);
// → nothing
```

<a id="policy-update"></a>

**`policy/update`** - records `policy.update`

```ts
utility.hook["policy/update"](policyData: PolicyUpdate): Promise<Policy>
```

Saves a policy, found by its `uuid`, and returns it. With `item` its members, businesses and memberships are replaced: one row per resource with its `resource_uuid` list and `inverse` to exclude them instead of granting. Without `item` they stay.

- **Types:** [PolicyUpdate](types.md#policyupdate), [Policy](types.md#policy)
- **Throws:** `invalid policy id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)
- **Note:** `active` left out switches the policy off. `code` and `name` are required.

Example:

```ts
// grants the membership Premium, but keeps out one business of it - `item` replaces what the policy held;
// `code`, `name` and `active` are written as well
const policy = utility.hook["cache/get-resource-by-key"]<Policy>("policy", "uuid", policyUuid);
const updated = await utility.hook["policy/update"]({
    uuid: policy.uuid,
    code: policy.code,
    name: policy.name,
    active: true,
    item: [
        { resource: "membership", resource_uuid: [membershipUuid] },
        { resource: "business", resource_uuid: [businessUuid], inverse: true }
    ]
});
// → { uuid: "5b97…", code: "premium", active: true, inverse: ["business"],
//     item: { membership: [{ name: "Premium", … }], business: [{ name: "Bäckerei Krume GmbH", … }], member: [] }, … }
```

<a id="policy-verify"></a>

**`policy/verify`**

```ts
utility.hook["policy/verify"](
    resourceData: ResourceBase,
    requestResourceData?: {
        uuid: ResourceUUID;
        _resource?: ResourceIdentifier | null;
        business_uuid?: ResourceUUID | null;
        business?: Business | null;
        membership_uuid?: ResourceUUID | null;
        membership?: Membership | null;
    },
    resource?: ResourceIdentifier
): boolean
```

Checks whether the requester `requestResourceData` (e.g. the signed-in member) may open `resourceData` (a page, post, article or file) by the active policies of the item and of its collections. It changes nothing.

- **Types:** [ResourceBase](types.md#resourcebase), [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier), [Business](types.md#business), [Membership](types.md#membership)
- **Returns:** `true` when the item has no active policy or one of them applies to the requester, else `false` - always for a guest or a missing requester.
- **Throws:** `can not detect resource` - neither `requestResourceData._resource` nor `resource` names the requester
- **Note:** An inactive business grants nothing, neither as a business nor through its membership, but it still excludes. See [members.md](members.md#policies).

Example:

```ts
// whether the member of the session may open a page - by the active policies of the page and of its collections
const page = utility.hook["cache/get-resource-by-key"]<Page>("page", "uuid", pageUuid);
const { resource, uuid } = utility.session.getIssuer();
const requester = utility.hook["cache/get-resource-by-key"]<Member>(resource, "uuid", uuid);
const allowed = utility.hook["policy/verify"](page, requester, resource);
// → true - or false for a guest, or when no active policy of the page applies to the member
```

### Sessions

The fields, the API and the events of sessions are in [resources.md](resources.md#sessions).

<a id="session-signin-code"></a>

**`session/signin/code`**

```ts
utility.hook["session/signin/code"](
    emailAddress: string,
    code: string,
    target?: Environment
): Promise<{ issuer: ResourceBase; resource: ResourceIdentifier }>
```

Checks the 6-digit `code` of a signin mail for `emailAddress` and returns the account. It uses up the mail, link included, and signs nothing in: `session/signin/execute` does that.

- **Types:** [Environment](types.md#environment), [ResourceBase](types.md#resourcebase), [ResourceIdentifier](types.md#resourceidentifier)
- **Throws:** `400` - `target` is not `frontend`, or the code does not have 6 digits
- **Throws:** `429` - more than 10 codes for the address in 15 minutes
- **Throws:** `403` - no account, no open code fits, or the account or its business is inactive
- **Note:** Five wrong codes for an account invalidate every open signin mail of it.

Example:

```ts
// the 6-digit code of the signin mail (session/signin/request), typed in instead of opening the link - it checks
// the code and uses the mail up, the signin itself is session/signin/execute
const { issuer, resource } = await utility.hook["session/signin/code"](input.email, "482913", "frontend");
await utility.hook["session/signin/execute"](utility.session.id, issuer.uuid, resource as SessionIssuer);
// → { issuer: { uuid: "c7a2…", email: "anna.schmidt@example.com", … }, resource: "member" }
```

<a id="session-signin-execute"></a>

**`session/signin/execute`**

```ts
utility.hook["session/signin/execute"](
    sessionId: SessionId,
    issuerUuid: ResourceUUID,
    issuerResource: SessionIssuer
): Promise<void>
```

Signs the session `sessionId` in as the account `issuerUuid` and records the event `signin`. `issuerResource` is `member`, the code of a resource on the member template, or `user` for the backend.

- **Types:** [SessionId](types.md#sessionid), [ResourceUUID](types.md#resourceuuid), [SessionIssuer](types.md#sessionissuer)
- **Throws:** `can not find session with id <id>` - the session does not exist
- **Note:** It checks nothing: verify the account first, e.g. with `session/signin/validate`, `session/signin/two-factor` or `session/signin/code`.
- **Note:** On the frontend the guest of the session is deleted; its cart does not carry over.

Example:

```ts
// signs the session in once the account is verified - it checks nothing itself. the guest of the session is
// deleted, its cart does not carry over
const member = await utility.hook["session/signin/validate"](input.email, input.password, utility.session.id);
await utility.hook["session/signin/execute"](utility.session.id, member.uuid, "member");
// → nothing - the session is signed in as the member and the event signin is recorded
```

<a id="session-signin-request"></a>

**`session/signin/request`**

```ts
utility.hook["session/signin/request"](
    sessionId: SessionId,
    targetNamespace: Environment,
    emailAddress: string,
    redirectUrl?: string
): Promise<{
    issuer: MemberTemplate;
    resource: ResourceIdentifier;
    target: Environment;
    token: TokenRaw;
}>
```

Mails a signin link to the account of `emailAddress`: for `frontend` a member or an item of a resource on the member template, with a 6-digit code as well; for `backend` a user. `redirectUrl` is where the link leads after the signin; only a path of the instance is kept.

- **Types:** [SessionId](types.md#sessionid), [Environment](types.md#environment), [MemberTemplate](types.md#membertemplate), [ResourceIdentifier](types.md#resourceidentifier), [TokenRaw](types.md#tokenraw)
- **Returns:** The account, its resource, the target and the signin token, its secret included.
- **Throws:** `429` - 5 mails per address or 10 per session in 15 minutes
- **Throws:** `403` - member signin is switched off, or the account or its business is inactive
- **Throws:** `404` - no member for the address (for `backend`: `user with email <email> not found`)
- **Throws:** `email_failed` (502) - the mail could not be sent
- **Note:** Link and code are valid for two hours. Earlier links stay valid. See [members.md](members.md#sign-in).

Example:

```ts
// a signin without a password: a mail with a link and a 6-digit code (session/signin/code), valid for two hours.
// after the signin the link leads to /account
const { issuer, resource } = await utility.hook["session/signin/request"](
    utility.session.id,
    "frontend",
    input.email,
    "/account"
);
// → { issuer: { uuid: "c7a2…", email: "anna.schmidt@example.com", … }, resource: "member", target: "frontend",
//     token: { type: "signin", … } }
```

<a id="session-signin-two-factor"></a>

**`session/signin/two-factor`**

```ts
utility.hook["session/signin/two-factor"](
    challenge: string,
    code: string,
    sessionId: SessionId
): Promise<MemberTemplate>
```

Checks the `code` of the authenticator app, or a recovery code, for the `challenge` that `session/signin/validate` threw, and returns the account. It signs nothing in: `session/signin/execute` does that.

- **Types:** [SessionId](types.md#sessionid), [MemberTemplate](types.md#membertemplate)
- **Throws:** `two_factor_invalid` (403) - the code does not fit
- **Throws:** `two_factor_expired` (401) - the challenge is unknown, expired or of another session, it was the fifth wrong code, or the account is inactive: ask for the password again
- **Throws:** `429` - more than 10 codes for the account in 15 minutes
- **Note:** A challenge lasts 5 minutes. A code counts once. See [members.md](members.md#two-factor-authentication).

Example:

```ts
// the second step of a signin with a password: session/signin/validate threw two_factor_required with a
// challenge, the form asked for the code of the authenticator app (or a recovery code)
try {
    const member = await utility.hook["session/signin/two-factor"](input.challenge, input.code, utility.session.id);
    await utility.hook["session/signin/execute"](utility.session.id, member.uuid, "member");
    // → the member - now signed in
} catch (error) {
    // two_factor_invalid: ask for the code again - two_factor_expired: ask for the password again
    if (reasonOf(error) !== "two_factor_invalid") {
        throw error;
    }
}
```

<a id="session-signin-validate"></a>

**`session/signin/validate`**

```ts
utility.hook["session/signin/validate"](
    email: string,
    password: string,
    sessionId?: string,
    target?: "frontend" | "backend"
): Promise<MemberTemplate>
```

Checks `email` and `password` and returns the account: for `frontend` a member or an item of a resource on the member template, for `backend` a user. It signs nothing in: `session/signin/execute` does that.

- **Types:** [MemberTemplate](types.md#membertemplate)
- **Throws:** `429` - 10 attempts per address or 30 per session in 15 minutes
- **Throws:** `invalid combination of email and password` - wrong address or password, no password set, inactive account or business, or member signin switched off
- **Throws:** `two_factor_required` (401) - the password fits and the account has a second factor: its `data.challenge` goes with the code to `session/signin/two-factor`
- **Note:** An account with a second factor needs `sessionId`; without it the answer is `invalid combination of email and password`.

Example:

```ts
// checks email and password - pass the session, so that an account with a second factor gets its challenge
try {
    const member = await utility.hook["session/signin/validate"](input.email, input.password, utility.session.id);
    await utility.hook["session/signin/execute"](utility.session.id, member.uuid, "member");
    // → { uuid: "c7a2…", email: "anna.schmidt@example.com", has_two_factor: false, _resource: "member", … }
} catch (error) {
    if (reasonOf(error) === "two_factor_required") {
        // the password fits - ask for the code and hand both to session/signin/two-factor
        const { challenge } = (error as { data: { challenge: string } }).data;
        void challenge;
    } else {
        // invalid combination of email and password, or 429 for too many attempts
        throw error;
    }
}
```

<a id="session-signup-code"></a>

**`session/signup/code`**

```ts
utility.hook["session/signup/code"](
    emailAddress: string,
    code: string,
    data?: SignupExecuteData
): Promise<SignupExecuteResult>

type SignupExecuteData = {
    password?: string | null | undefined;
    first_name?: string | null | undefined;
    last_name?: string | null | undefined;
    gender_uuid?: ResourceUUID | null | undefined;
};

type SignupExecuteResult = {
    issuer: MemberTemplate;
    resource: ResourceIdentifier;
    active: boolean;
    config: SignupTokenConfig;
};
```

Completes a signup with the 6-digit `code` of the signup mail for `emailAddress` instead of its link, e.g. in the browser session of an app. It creates the account as `session/signup/execute` does, with `data`, and signs nothing in.

- **Returns:** The new account, its resource, whether it is active, and what `session/signup/request` kept with the link.
- **Throws:** `400` - the code does not have 6 digits
- **Throws:** `429` - more than 10 codes for the address in 15 minutes
- **Throws:** `403` - no open code fits, or what `session/signup/execute` refuses
- **Note:** Five wrong codes for an address invalidate every open signup mail of it.
- **Note:** The code lives as long as the link and is used up with it.

Example:

```ts
// the 6-digit code of the signup mail (session/signup/request), typed in instead of opening the link - e.g. in the
// browser session of an app. it creates the account like the link; the signin is session/signin/execute
const { issuer, resource, active } = await utility.hook["session/signup/code"](input.email, "482913");
if (active) {
    await utility.hook["session/signin/execute"](utility.session.id, issuer.uuid, resource as SessionIssuer);
}
// → { issuer: { uuid: "c7a2…", … }, resource: "member", active: true, config: { email: "anna.schmidt@example.com", … } }
```

<a id="session-signup-execute"></a>

**`session/signup/execute`**

```ts
utility.hook["session/signup/execute"](
    token: string,
    data?: {
        password?: string | null;
        first_name?: string | null;
        last_name?: string | null;
        gender_uuid?: ResourceUUID | null;
    }
): Promise<{
    issuer: MemberTemplate;
    resource: ResourceIdentifier;
    active: boolean;
    config: {
        email: string;
        first_name?: string | null;
        last_name?: string | null;
        gender_uuid?: ResourceUUID | null;
        redirect?: string | null;
        path?: string;
    };
}>
```

Redeems a signup `token`: creates the account with `data` (names given here win over those of the request), uses up every signup link of the address and records the event `signup`. The account is active with the signup mode `direct` and inactive with `approval`.

- **Types:** [ResourceUUID](types.md#resourceuuid), [MemberTemplate](types.md#membertemplate), [ResourceIdentifier](types.md#resourceidentifier)
- **Returns:** The new account, its resource, whether it is active, and what `session/signup/request` kept with the link.
- **Throws:** `403` - the token is unknown or expired, signup or member signin is switched off, the resource is not open for signup, the domain is refused, or the address was taken meanwhile
- **Throws:** `400` - an empty or too short password, no first or last name, an unknown gender, or an address the filters refuse
- **Note:** It signs nothing in; in `direct` mode `session/signin/execute` does that. See [members.md](members.md#sign-up).

Example:

```ts
// the page of the link of the signup mail: the token from its address, the password from the form - names given
// here win over those of session/signup/request
const { issuer, resource, active, config } = await utility.hook["session/signup/execute"](input.token, {
    password: input.password,
    first_name: "Anna",
    last_name: "Schmidt"
});
// with the signup mode direct the account is active and may be signed in at once - with approval it waits
if (active) {
    await utility.hook["session/signin/execute"](utility.session.id, issuer.uuid, resource as SessionIssuer);
}
// → { issuer: { uuid: "c7a2…", … }, resource: "member", active: true,
//     config: { email: "anna.schmidt@example.com", first_name: "Anna", redirect: "/welcome", path: "/signup" } }
```

<a id="session-signup-request"></a>

**`session/signup/request`**

```ts
utility.hook["session/signup/request"](
    sessionId: SessionId,
    emailAddress: string,
    options?: {
        resource?: ResourceIdentifier | null | undefined;
        first_name?: string | null | undefined;
        last_name?: string | null | undefined;
        gender_uuid?: ResourceUUID | null | undefined;
        redirect?: string | null | undefined;
        path?: string | null | undefined;
        expiry_minutes?: number | undefined;
    }
): Promise<{ sent: boolean; resource: ResourceIdentifier }>
```

Mails a signup link and a 6-digit code for it (`session/signup/code`) to `emailAddress` for a new member, or with `options.resource` an item of a resource on the member template. Names and gender are kept with the link for `session/signup/execute`; `redirect` (after the signup) and `path` (the page of the link, default `/signup`) only when they are paths of the instance.

- **Types:** [SessionId](types.md#sessionid), [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Returns:** `sent: false` when no mail went out: the address is taken, too many requests, or the mail failed; and the resource.
- **Throws:** `403` - signup or member signin is switched off, the resource is not open for signup, or the domain is refused
- **Throws:** `400` - not a valid address, a `+` tag or a role address the settings refuse, or an unknown gender
- **Note:** Do not show `sent` to the visitor: it tells whether the address has an account.
- **Note:** A new request invalidates the links mailed before for the address. The link is valid for two hours unless `expiry_minutes` says otherwise.

Example:

```ts
// a signup form: a mail with a link to /signup that is valid for a day - the visitor sees the same answer
// whether the address was free or not, `sent` would tell
const { resource } = await utility.hook["session/signup/request"](utility.session.id, input.email, {
    first_name: "Anna",
    last_name: "Schmidt",
    redirect: "/welcome",
    expiry_minutes: 24 * 60
});
// → { sent: true, resource: "member" }
```

### Tokens

The fields, the API and the events of tokens are in [resources.md](resources.md#tokens).

<a id="token-access-create"></a>

**`token/access/create`** - records `<resource>.token.create`

```ts
utility.hook["token/access/create"](
    tokenData: {
        api_uuid?: ResourceUUID;
        resource?: ResourceIdentifier;
        resource_uuid?: ResourceUUID;
        name?: string | null;
        expires_at?: Date | null;
        config?: Record<string, any> | null;
    }
): Promise<{ token: string; data: APIToken }>
```

Creates an access token: an API key with `api_uuid`, or a [member token](member-access.md#member-tokens) with `resource` (`member` or a resource on the member template) and `resource_uuid`. `name` says what holds it, e.g. the device.

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier), [APIToken](types.md#apitoken)
- **Returns:** `token`, the secret - the only time it is given out, as it is stored as a hash - and `data`, the token without it.
- **Throws:** `an access token needs an api or a member` - neither is given
- **Throws:** `can not find <resource> with uuid <uuid>` - the API or the member does not exist
- **Throws:** `an access token can not belong to a <resource>` - the resource is neither an API nor on the member template
- **Note:** Without `expires_at` it never expires. The event is recorded on the API key or the member that holds it.

Example:

```ts
// a member token for an app on a phone - it opens the API as the member until it expires or is deleted. the
// secret is given out this once, it is stored as a hash
const { token, data } = await utility.hook["token/access/create"]({
    resource: "member",
    resource_uuid: memberUuid,
    name: "iPhone of Anna",
    expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
});
// → { token: "<the secret>", data: { uuid: "0b4c…", type: "access", resource: "member", hint: "a1b2…f9e0",
//     name: "iPhone of Anna", expires_at: …, last_used_at: null, … } }

// an API key of an API instead
await utility.hook["token/access/create"]({ api_uuid: "3f6e9a10-2d4b-4c8e-a7f1-5b0c9d2e8a46", name: "Shop sync" });
```

<a id="token-access-get-by-resource"></a>

**`token/access/get-by-resource`**

```ts
utility.hook["token/access/get-by-resource"](
    resourceUuid: ResourceUUID,
    resource?: ResourceIdentifier
): APIToken[]
```

Returns the access tokens of an API (`resource` `api`, the default) or of a member (`member` or a resource on the member template), newest first, without the expired ones and without their secret.

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier), [APIToken](types.md#apitoken)

Example:

```ts
// the devices a member is signed in on - newest first, without the expired ones and without the secrets
const device = utility.hook["token/access/get-by-resource"](memberUuid, "member");
// the keys of an API - `api` is the default
const key = utility.hook["token/access/get-by-resource"]("3f6e9a10-2d4b-4c8e-a7f1-5b0c9d2e8a46");
// → [{ uuid: "0b4c…", name: "iPhone of Anna", hint: "a1b2…f9e0", last_used_at: …, expires_at: …, … }]
```

<a id="token-access-verify"></a>

**`token/access/verify`**

```ts
utility.hook["token/access/verify"](token: string): APIToken | null
```

Returns the access token a secret belongs to, without the secret, or `null` when there is none or it expired.

- **Types:** [APIToken](types.md#apitoken)
- **Note:** It does not check whether the API, the member or their business is active.

Example:

```ts
// an endpoint of an extension with a bearer token - null for an unknown or expired one. whether the API or the
// member is still active is not checked here
const token = utility.hook["token/access/verify"](header.replace(/^Bearer /, ""));
if (!token) {
    throw utility.status(401, "unauthorized", "the token is not valid");
}
// → { uuid: "0b4c…", type: "access", resource: "member", resource_uuid: "c7a2…", … }
```

<a id="token-create"></a>

**`token/create`**

```ts
utility.hook["token/create"](
    tokenData: {
        resource: ResourceIdentifier;
        resource_uuid: ResourceUUID;
        type: "preview" | "share" | "webauthn_signin" | "webauthn_registration";
        name?: string | null;
        config?: Record<string, any> | null;
        expires_at?: Date;
    }
): Promise<Token>
```

Creates a token of a type stored in plain text, with a generated secret, and returns it with the secret.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [Token](types.md#token)
- **Throws:** `a token of type <type> is created by token/<type>/create` - the type is stored as a hash; use `token/access/create` or `token/generic/create`
- **Note:** Without `expires_at` the token never expires.

Example:

```ts
// a link that shows a page before it is published - the token is stored in plain text and returned with it
const token = await utility.hook["token/create"]({
    resource: "page",
    resource_uuid: pageUuid,
    type: "preview",
    name: "Review by the editor",
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
});
// → { uuid: "9d1a…", type: "preview", token: "<the secret>", resource: "page", resource_uuid: "…", hint: null,
//     expires_at: …, … }
```

<a id="token-delete"></a>

**`token/delete`** - records `<resource>.token.delete`

```ts
utility.hook["token/delete"](tokenUuid: ResourceUUID, options?: EventHookOptions): Promise<void>
```

Deletes a token of any type by its uuid. A member token stops opening the API at once.

- **Types:** [ResourceUUID](types.md#resourceuuid), [EventHookOptions](types.md#eventhookoptions)
- **Note:** Only `access` and `generic` tokens record the event, on the holder; `options.event: false` records nothing. An unknown uuid is no error.

Example:

```ts
// signs a device of the member out - its member token stops opening the API at once
await utility.hook["token/delete"](tokenUuid);
// without the event on the holder, e.g. when cleaning up
await utility.hook["token/delete"](tokenUuid, { event: false });
// → nothing - an unknown uuid is no error
```

<a id="token-generic-create"></a>

**`token/generic/create`** - records `<resource>.token.create`

```ts
utility.hook["token/generic/create"](
    tokenData: {
        resource: ResourceIdentifier;
        resource_uuid: ResourceUUID;
        scope: string;
        name?: string | null;
        config?: Record<string, any> | null;
        expires_at?: Date | null;
        token?: string;
    },
    options?: EventHookOptions
): Promise<{ token: string; data: Omit<Token, "token"> }>
```

Creates a generic token: a long-lived secret an extension hands out for a purpose of its own, e.g. an app password. `scope` names the purpose; `token/generic/verify` accepts it for that scope only. `token` sets the secret instead of a generated one.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [EventHookOptions](types.md#eventhookoptions), [Token](types.md#token)
- **Returns:** `token`, the secret - the only time it is given out, as it is stored as a hash - and `data`, the token without it.
- **Throws:** `a generic token needs a scope` - `scope` is empty
- **Throws:** `a generic token needs at least 16 characters` - the `token` given is shorter
- **Note:** Without `expires_at` it never expires. The event is recorded on the holder; `options.event: false` records nothing.

Example:

```ts
// an app password of an extension, e.g. for a calendar app that can not sign in with a passkey - verified only
// for its scope. the secret is given out this once
const { token, data } = await utility.hook["token/generic/create"]({
    resource: "member",
    resource_uuid: memberUuid,
    scope: "caldav",
    name: "Calendar on the laptop"
});
// → { token: "<the secret>", data: { uuid: "6e2f…", type: "generic", scope: "caldav", hint: "c3d4…7a8b",
//     name: "Calendar on the laptop", … } }
```

<a id="token-generic-get-by-resource"></a>

**`token/generic/get-by-resource`**

```ts
utility.hook["token/generic/get-by-resource"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    scope: string
): Omit<Token, "token">[]
```

Returns the generic tokens of `scope` an item holds, newest first, without the expired ones and without their secret.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [Token](types.md#token)

Example:

```ts
// the app passwords of the member, for a list in its account - without their secret
const token = utility.hook["token/generic/get-by-resource"]("member", memberUuid, "caldav");
// → [{ uuid: "6e2f…", scope: "caldav", name: "Calendar on the laptop", hint: "c3d4…7a8b", … }]
```

<a id="token-generic-verify"></a>

**`token/generic/verify`**

```ts
utility.hook["token/generic/verify"](scope: string, token: string): Omit<Token, "token"> | null
```

Returns the generic token a secret belongs to, without the secret, when it was created for `scope` and has not expired; else `null`.

- **Types:** [Token](types.md#token)

Example:

```ts
// the password a calendar app sends - accepted only when it was created for the scope caldav
const token = utility.hook["token/generic/verify"]("caldav", password);
if (!token) {
    throw utility.status(401, "unauthorized", "wrong app password");
}
// → { uuid: "6e2f…", scope: "caldav", resource: "member", resource_uuid: "c7a2…", … } - or null
```

### Passkeys

The fields, the API and the events of passkeys are in [resources.md](resources.md#passkeys).

<a id="passkey-delete"></a>

**`passkey/delete`**

```ts
utility.hook["passkey/delete"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    passkeyUuid: ResourceUUID
): Promise<void>
```

Deletes the passkey `passkeyUuid` of an account: `resource` is `user`, `member` or the code of a resource on the member template, `resourceUuid` the account.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Throws:** `403` - the passkey does not exist or belongs to another account
- **Note:** A copy made with `passkey/link` for another account stays there.

Example:

```ts
// the member of the session removes one of its passkeys - one of another account throws a 403
const { resource, uuid } = utility.session.getIssuer();
await utility.hook["passkey/delete"](resource, uuid, passkeyUuid);
// → nothing
```

<a id="passkey-get-by-resource"></a>

**`passkey/get-by-resource`**

```ts
utility.hook["passkey/get-by-resource"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<Omit<PasskeyRaw, "public_key">[]>
```

Returns the passkeys of an account (`user`, `member` or a resource on the member template), oldest first, without their public key.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [PasskeyRaw](types.md#passkeyraw)

Example:

```ts
// the passkeys of the member of the session, for a list in its account
const { resource, uuid } = utility.session.getIssuer();
const passkey = await utility.hook["passkey/get-by-resource"](resource, uuid);
// → [{ uuid: "2a7c…", name: "MacBook", device_type: "multiDevice", backed_up: true, transports: ["internal"],
//     created_at: …, last_used_at: …, … }]
```

<a id="passkey-link"></a>

**`passkey/link`**

```ts
utility.hook["passkey/link"](
    passkeyUuid: ResourceUUID,
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<Omit<PasskeyRaw, "public_key">>
```

Lets another account of the same person sign in with a passkey it already has, e.g. the user of the backend with the passkey of the member: stores the passkey `passkeyUuid` for the account `resourceUuid` of `resource` as well and returns the new copy.

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier), [PasskeyRaw](types.md#passkeyraw)
- **Throws:** `403` - `resource` can not hold a passkey
- **Throws:** `404` - the account does not exist
- **Throws:** `passkey with uuid <uuid> not found` - no passkey has this uuid
- **Throws:** `a passkey can not be linked to the account that already holds it` - the passkey already belongs to this account
- **Note:** Whoever holds the passkey signs in to both accounts, so link it only between accounts of the same person. Deleting it for one account leaves it for the other.

Example:

```ts
// the same person has a member and a user of the backend: its passkey of the member signs in the user as well -
// only ever link accounts of one person
const copy = await utility.hook["passkey/link"](passkeyUuid, "user", userUuid);
// → { uuid: "f1e8…", resource: "user", resource_uuid: "…", name: "MacBook", … } - a copy of its own
```

<a id="passkey-registration-options"></a>

**`passkey/registration/options`**

```ts
utility.hook["passkey/registration/options"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<Record<string, any>>
```

Starts the enrolment of a new passkey for an account that is signed in (`user`, `member` or a resource on the member template) and returns the options for `navigator.credentials.create`. Their challenge is valid for 2 minutes; the passkeys the account holds are excluded.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Returns:** The registration options of WebAuthn in their JSON form (`PublicKeyCredentialCreationOptionsJSON`), with a discoverable credential required.
- **Throws:** `403` - `resource` can not hold a passkey
- **Throws:** `404` - the account does not exist
- **Note:** The next step is `passkey/registration/verify` with the challenge and the credential the browser created.

Example:

```ts
// the first step of adding a passkey: the options go to the browser, `navigator.credentials.create`, and its
// answer with the challenge to passkey/registration/verify within 2 minutes
const { resource, uuid } = utility.session.getIssuer();
const options = await utility.hook["passkey/registration/options"](resource, uuid);
// → { challenge: "q3Vb…", rp: { name: "…", id: "example.com" }, user: { … }, excludeCredentials: [ … ],
//     authenticatorSelection: { residentKey: "required", … }, … }
```

<a id="passkey-registration-verify"></a>

**`passkey/registration/verify`**

```ts
utility.hook["passkey/registration/verify"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    challenge: string,
    credential: Record<string, any>,
    name?: string | null
): Promise<PasskeyRaw>
```

Checks the `credential` the browser created (the JSON of `navigator.credentials.create`, `RegistrationResponseJSON`) against the `challenge` of `passkey/registration/options` and stores the passkey for the account under `name`.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [PasskeyRaw](types.md#passkeyraw)
- **Returns:** The new passkey, its public key included.
- **Throws:** `403` - the challenge is unknown or expired, belongs to another account, or the credential does not verify
- **Throws:** `404` - the account does not exist

Example:

```ts
// the second step: the answer of the browser against the challenge of passkey/registration/options
const { resource, uuid } = utility.session.getIssuer();
const { public_key, ...passkey } = await utility.hook["passkey/registration/verify"](
    resource,
    uuid,
    challenge,
    credential,
    "MacBook"
);
// → { uuid: "2a7c…", name: "MacBook", credential_id: "…", public_key: "…", device_type: "multiDevice", … }
```

### Second factors

The fields, the API and the events of second factors are in [resources.md](resources.md#second-factors).

<a id="two-factor-recovery-regenerate"></a>

**`two_factor/recovery-regenerate`**

```ts
utility.hook["two_factor/recovery-regenerate"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<{ recovery_code: string[] }>
```

Creates new recovery codes for an account with a second factor; the former ones stop working.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Returns:** The ten codes (`XXXXX-XXXXX`) in plain text, the only time they are shown.
- **Throws:** `404` - the account has no confirmed second factor

Example:

```ts
// new recovery codes - the former ones stop working. show them once, they are stored as hashes
const { resource, uuid } = utility.session.getIssuer();
const { recovery_code } = await utility.hook["two_factor/recovery-regenerate"](resource, uuid);
// → { recovery_code: ["7KQ2M-XW4PA", "B9T3N-HC6RE", …] } - ten of them
```

<a id="two-factor-remove"></a>

**`two_factor/remove`** - records `<resource>.two_factor.disable`

```ts
utility.hook["two_factor/remove"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<void>
```

Removes the second factor of an account, or a setup that waits for its first code. The next signin with the password asks for no code.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Note:** It checks nothing: confirm first that it is the account itself (`two_factor/verify`, `shared/verify-password`) or an administrator. The event is recorded only when a confirmed factor was removed.

Example:

```ts
// it checks nothing - the member confirms with a code first
const { resource, uuid } = utility.session.getIssuer();
if (await utility.hook["two_factor/verify"](resource, uuid, input.code)) {
    await utility.hook["two_factor/remove"](resource, uuid);
}
// → nothing - the next signin with the password asks for no code
```

<a id="two-factor-setup-confirm"></a>

**`two_factor/setup-confirm`** - records `<resource>.two_factor.enable`

```ts
utility.hook["two_factor/setup-confirm"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    code: string
): Promise<{ recovery_code: string[] }>
```

Confirms the setup of `two_factor/setup-start` with the first `code` of the authenticator app. From now on a signin with the password asks for a code.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Returns:** The ten recovery codes in plain text, the only time they are shown.
- **Throws:** `429` - more than 10 codes for the account in 15 minutes
- **Throws:** `404` - no setup waits for a code
- **Throws:** `400` - the code does not fit

Example:

```ts
// the first code of the authenticator app, after two_factor/setup-start - from now on the signin asks for a code
const { resource, uuid } = utility.session.getIssuer();
const { recovery_code } = await utility.hook["two_factor/setup-confirm"](resource, uuid, "482913");
// → { recovery_code: ["7KQ2M-XW4PA", "B9T3N-HC6RE", …] } - show them once
```

<a id="two-factor-setup-start"></a>

**`two_factor/setup-start`**

```ts
utility.hook["two_factor/setup-start"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    account: string
): Promise<{ secret: string; uri: string; qr: string }>
```

Starts the setup of a second factor for an account: a new secret for the authenticator app. `account` is what the app names the entry, e.g. the email address.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Returns:** The secret in groups of four, its `otpauth://` address and a QR code (svg as a data url for an `<img>`).
- **Note:** A factor the account has is removed at once, without the event `<resource>.two_factor.disable`; until `two_factor/setup-confirm` the signin asks for no code.

Example:

```ts
// a new secret for the authenticator app: show the QR code, or the secret to type in. a factor the member had is
// gone at once - until two_factor/setup-confirm the signin asks for no code
const { resource, uuid } = utility.session.getIssuer();
const member = utility.hook["cache/get-resource-by-key"]<Member>(resource, "uuid", uuid);
const { secret, uri, qr } = await utility.hook["two_factor/setup-start"](resource, uuid, member.email);
// → { secret: "JBSW Y3DP EHPK 3PXP …", uri: "otpauth://totp/…", qr: "data:image/svg+xml;base64,…" }
```

<a id="two-factor-status"></a>

**`two_factor/status`**

```ts
utility.hook["two_factor/status"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<TwoFactorStatus | null>
```

Returns whether an account has a confirmed second factor, without its secret.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [TwoFactorStatus](types.md#twofactorstatus)
- **Returns:** `active`, `confirmed_at`, `last_used_at` and `recovery_count` (recovery codes left); `null` for no factor or one still being set up.

Example:

```ts
// for the security page of the account: whether a code is asked for and how many recovery codes are left
const { resource, uuid } = utility.session.getIssuer();
const status = await utility.hook["two_factor/status"](resource, uuid);
// → { active: true, confirmed_at: …, last_used_at: …, recovery_count: 8 } - or null without a factor
```

<a id="two-factor-verify"></a>

**`two_factor/verify`**

```ts
utility.hook["two_factor/verify"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    code: string
): Promise<boolean>
```

Checks a code of the authenticator app or a recovery code of an account and uses it up, e.g. before the account removes its second factor.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Returns:** Whether the code fits; `false` for an account without a second factor.
- **Throws:** `429` - more than 10 codes for the account in 15 minutes, signin included

Example:

```ts
// a code of the authenticator app or a recovery code before a sensitive change - a code counts once
const { resource, uuid } = utility.session.getIssuer();
const valid = await utility.hook["two_factor/verify"](resource, uuid, input.code);
// → true - false for a wrong code or an account without a second factor
```

### Password reset

The three steps of a reset of the password of a member, as described in [members.md](members.md#password-reset).

<a id="password-reset-execute"></a>

**`password/reset/execute`**

```ts
utility.hook["password/reset/execute"](
    token: string,
    password: string
): Promise<{ issuer: ResourceBase; resource: ResourceIdentifier }>
```

Sets `password` for the account of a reset `token` and uses the token up. It does not sign in.

- **Types:** [ResourceBase](types.md#resourcebase), [ResourceIdentifier](types.md#resourceidentifier)
- **Returns:** The account and its resource.
- **Throws:** `400` - no password, or shorter than `PASSWORD_LENGTH_MIN`; the token stays for another try
- **Throws:** `403` - the token is unknown, used or expired, or the account or its business is inactive
- **Note:** Every signin of the account ends: its sessions in all browsers and its member tokens. See [members.md](members.md#password-reset).

Example:

```ts
// the form of the link of the reset mail: the new password - every session and member token of the account ends,
// it is not signed in
const { issuer, resource } = await utility.hook["password/reset/execute"](input.token, input.password);
// → { issuer: { uuid: "c7a2…", email: "anna.schmidt@example.com", … }, resource: "member" }
```

<a id="password-reset-request"></a>

**`password/reset/request`**

```ts
utility.hook["password/reset/request"](
    sessionId: SessionId,
    targetNamespace: Environment,
    emailAddress: string,
    options?: { path?: string | null; expiry_minutes?: number }
): Promise<{ sent: boolean }>
```

Mails a link to set a new password to the account of `emailAddress`: for `frontend` a member or an item of a resource on the member template, for `backend` a user. `options.path` is the page the link points at (default `/password-reset`), `options.expiry_minutes` how long it is valid (default two hours).

- **Types:** [SessionId](types.md#sessionid), [Environment](types.md#environment)
- **Returns:** `sent: false` when no mail went out: unknown address, inactive account or business, member signin switched off, too many requests or a failed mail. It never throws.
- **Note:** Do not show `sent` to the visitor: it tells whether the address has an account.
- **Note:** A new request invalidates the links mailed before. 5 mails per address and 10 per session in 15 minutes.

Example:

```ts
// a form "forgot password" - it never throws, and the visitor sees the same answer whether the address has an
// account or not
await utility.hook["password/reset/request"](utility.session.id, "frontend", input.email, {
    path: "/password-reset",
    expiry_minutes: 30
});
// → { sent: true }
```

<a id="password-reset-verify"></a>

**`password/reset/verify`**

```ts
utility.hook["password/reset/verify"](
    token: string
): Promise<{ issuer: ResourceBase; resource: ResourceIdentifier; token: Token }>
```

Checks a reset `token` without using it up, e.g. before the form for the new password is shown.

- **Types:** [ResourceBase](types.md#resourcebase), [ResourceIdentifier](types.md#resourceidentifier), [Token](types.md#token)
- **Returns:** The account, its resource and the token.
- **Throws:** `403` - the token is unknown, used or expired, or the account or its business is inactive

Example:

```ts
// before the form for the new password is shown - the token is not used up
try {
    const { issuer } = await utility.hook["password/reset/verify"](input.token);
    // → { issuer: { uuid: "c7a2…", email: "anna.schmidt@example.com", … }, resource: "member", token: { … } }
    void issuer;
} catch {
    // 403: unknown, used or expired - offer a new mail
}
```

## AI

[AI instances](#ai-instances) · [Language models](#language-models)

### AI instances

The fields, the API and the events of ai instances are in [resources.md](resources.md#ai-instances).

<a id="ai-instance-create"></a>

**`ai_instance/create`** - records `ai_instance.create`

```ts
utility.hook["ai_instance/create"](aiInstanceData: AiInstanceInsert): Promise<AiInstance>
```

Creates an AI instance from the settings given and returns it. The first instance becomes the default; `default: true` takes the default from every other instance.

- **Types:** [AiInstanceInsert](types.md#aiinstanceinsert), [AiInstance](types.md#aiinstance)
- **Throws:** A message naming the problem - an unknown `type`, a `code` that breaks the rules of an ID or is taken (see [IDs](content.md#ids)), no `name`, an address without `http://` or `https://`, an unknown capability, or a value out of range (temperature 0 to 2, timeout 1 to 3600 seconds, budgets whole numbers of at least 0)

Example:

```ts
// a local Ollama server for the content and the embeddings - the first instance becomes the default. `code` is
// how extensions and the settings name it, the key is stored encrypted (a local server needs none)
const instance = await utility.hook["ai_instance/create"]({
    type: "openai_compatible",
    code: "local",
    name: "Ollama",
    description: "The server in the office",
    base_url: "http://ollama:11434/v1",
    api_key: null,
    model: "qwen3:14b",
    model_embedding: "nomic-embed-text",
    timeout: 120,
    capability: ["tools", "json_schema", "embedding"],
    purpose: ["content", "translate"],
    data_policy: "local",
    log_content: false,
    budget_monthly: null,
    rate_limit: 30,
    active: true,
    created_by: userUuid
});
// → { uuid: "c7a2…", type: "openai_compatible", code: "local", name: "Ollama", model: "qwen3:14b", default: true,
//     active: true, config: { header: null, provider_option: null }, _resource: "ai_instance", … }
```

<a id="ai-instance-delete"></a>

**`ai_instance/delete`** - records `ai_instance.delete`

```ts
utility.hook["ai_instance/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes an item of [AI instances](resources.md#ai-instances) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

Example:

```ts
// the events of its calls stay as its history. was it the default, the single active instance left takes over -
// with more than one, none is the default until one is chosen
await utility.hook["ai_instance/delete"](aiInstanceUuid);
// → nothing
```

<a id="ai-instance-models"></a>

**`ai_instance/models`**

```ts
utility.hook["ai_instance/models"](uuid: ResourceUUID): Promise<string[]>
```

Reads the models the endpoint of an AI instance offers, stores the list with the instance and returns it. Works for an inactive instance and one without a model, so a new instance can choose its first one.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `can not find ai instance with uuid …` - no instance has this uuid
- **Throws:** `ai_timeout`, `ai_unreachable`, `ai_provider_error` - the endpoint failed

Example:

```ts
// the models the endpoint offers, to choose the first one of a new instance - the list is kept with the instance
// (`config.model_available`); works for an inactive instance and one without a model
const model = await utility.hook["ai_instance/models"](aiInstanceUuid);
// → ["qwen3:14b", "qwen3:32b", "llama3.3:70b", "nomic-embed-text"]
```

<a id="ai-instance-test"></a>

**`ai_instance/test`** - records `ai_instance.request`

```ts
utility.hook["ai_instance/test"](uuid: ResourceUUID): Promise<AiInstanceTestResult>
```

Tests the connection of an AI instance, active or not: reads the models of its endpoint, sends a short chat and finds out whether the model calls tools, follows a JSON schema and, with an embedding model, makes embeddings. Stores the capabilities found (keeping `vision` and `streaming` as set) and the models of the endpoint, the models also when the test fails.

- **Types:** [ResourceUUID](types.md#resourceuuid), [AiInstanceTestResult](types.md#aiinstancetestresult)
- **Returns:** `{ ok, model, capability, duration_ms, error }` - `ok` is false with the reason in `error` when no model is chosen or the chat failed.
- **Throws:** `can not find ai instance with uuid …` - no instance has this uuid
- **Note:** A failed connection does not throw. The test records the event `ai_instance.request` with the kind `test`.

Example:

```ts
// checks the connection before the instance is turned on - a failed one does not throw, `ok` is false with the
// reason in `error`. the capabilities found are stored with the instance
const result = await utility.hook["ai_instance/test"](aiInstanceUuid);
if (!result.ok) {
    console.log(`the instance does not answer: ${result.error}`);
}
// → { ok: true, model: ["qwen3:14b", "nomic-embed-text"], capability: ["tools", "json_schema", "embedding"],
//     duration_ms: 1840, error: null }
```

<a id="ai-instance-update"></a>

**`ai_instance/update`** - records `ai_instance.update`

```ts
utility.hook["ai_instance/update"](aiInstanceData: AiInstanceUpdate): Promise<AiInstance>
```

Saves the settings given of an AI instance, found by its `uuid`, and returns it. `type`, `code` and `name` are required every time; a setting left out keeps its value, `api_key: null` removes the key.

- **Partial:** Changes only what is given - a property left out keeps its value. Unlike the update hooks, which write the whole item, the item need not be read first.
- **Types:** [AiInstanceUpdate](types.md#aiinstanceupdate), [AiInstance](types.md#aiinstance)
- **Throws:** `can not find ai instance with uuid …`, or the messages of `ai_instance/create`
- **Note:** `config` (headers, provider options) replaces the stored one as a whole.
- **Note:** `default: true` takes the default from every other instance.

Example:

```ts
// another model and a monthly budget - `type`, `code` and `name` are required every time, a setting left out
// keeps its value. `config` replaces the stored one as a whole, `api_key: null` would remove the key
const instance = await utility.hook["ai_instance/update"]({
    uuid: aiInstanceUuid,
    type: "anthropic",
    code: "claude",
    name: "Claude",
    model: "claude-sonnet-5-5",
    budget_monthly: 2_000_000,
    budget_user_monthly: 200_000,
    config: { header: null, provider_option: { top_p: 0.9 } },
    updated_by: userUuid
});
// → { uuid: "e90d…", type: "anthropic", code: "claude", model: "claude-sonnet-5-5", budget_monthly: 2000000, … }
```

### Language models

Calls of the language models of the AI instances, and the tools of the assistant. How instances, purposes and budgets work is in [ai.md](ai.md).

<a id="ai-chat"></a>

**`ai/chat`** - records `ai_instance.request`

```ts
utility.hook["ai/chat"](messages: AiMessage[], options?: AiChatOptions): Promise<AiChatResponse>
```

Sends `messages` to an AI instance and returns its answer with the tool calls the model asks for. The instance is the one `options.instance` names, else the one with `options.purpose`, else the default, see [ai.md](ai.md#which-instance-answers).

- **Types:** [AiMessage](types.md#aimessage), [AiChatOptions](types.md#aichatoptions), [AiChatResponse](types.md#aichatresponse)
- **Returns:** `{ message, tool_calls, finish_reason, usage, model, instance }` - `message` is the assistant message to append before the results of the tool calls, `instance` the code of the instance that answered.
- **Throws:** `ai_messages_missing` - `messages` is empty
- **Throws:** `ai_instance_missing`, `ai_instance_inactive`, `ai_instance_restricted` - no active instance fits, or the named one does not exist, is inactive or is restricted and does not answer the caller
- **Throws:** `ai_instance_incomplete` - the instance has no model
- **Throws:** `ai_capability_missing` - `options.tools` or an image needs `tools` or `vision`, which the instance lacks
- **Throws:** `ai_personal_data_blocked` - `options.personal_data` on an external instance without Allow personal data
- **Throws:** `ai_budget_exceeded`, `ai_budget_user_exceeded`, `ai_rate_limited` - a budget of this month or the calls per minute are used up
- **Throws:** `ai_timeout`, `ai_unreachable`, `ai_provider_error`, `ai_refused` - the provider failed, see [ai.md](ai.md#errors)
- **Note:** Runs no tools: the caller runs `tool_calls` and calls again with the results, see [ai.md](ai.md#tool-calls).
- **Note:** Every call, failed ones too, records the event `ai_instance.request` on the instance and counts against its budget.

Example:

```ts
// a conversation with one tool: the hook returns the calls the model asks for, the caller runs them and calls again
// with their results - until the model answers without a call
export async function answer(question: string): Promise<string | null> {
    const tools = [{
        name: "order_status",
        description: "The status of an order by its reference number",
        parameters: { type: "object", properties: { reference: { type: "string" } }, required: ["reference"] }
    }];
    const messages: AiMessage[] = [
        { role: "system", content: "You answer questions of customers about their orders." },
        { role: "user", content: question }
    ];
    for (let round = 0; round < 5; round++) {
        const result = await utility.hook["ai/chat"](messages, { purpose: "assistant", tools, source: "shop_support" });
        // → { message: { role: "assistant", content: null, tool_calls: [ … ] }, finish_reason: "tool_calls",
        //     tool_calls: [{ id: "call_1", name: "order_status", arguments: { reference: "A-1042" } }],
        //     usage: { prompt_tokens: 412, completion_tokens: 23, total_tokens: 435 }, model: "…", instance: "default" }
        messages.push(result.message);
        if (result.tool_calls.length === 0) {
            return result.message.content;
        }
        for (const call of result.tool_calls) {
            const argument = typeof call.arguments === "string" ? JSON.parse(call.arguments) : call.arguments;
            const status = await lookUpOrder(String(argument.reference));
            messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(status) });
        }
    }
    return null;
}
```

<a id="ai-complete"></a>

**`ai/complete`** - records `ai_instance.request`

```ts
utility.hook["ai/complete"](prompt: string, options?: AiChatOptions): Promise<string>
```

Sends `prompt` as one user message and returns the answer as text, with the thoughts some models write first (`<think>`) stripped. Takes the options of `ai/chat`.

- **Types:** [AiChatOptions](types.md#aichatoptions)
- **Throws:** `ai_prompt_missing` - `prompt` is empty
- **Throws:** The errors of `ai/chat`

Example:

```ts
// one prompt, the answer as plain text - for a short task without a conversation or tools. the thoughts some
// models write first (`<think>`) are stripped
const summary = await utility.hook["ai/complete"](
    `Summarize this review of a customer in one sentence:\n${text}`,
    { purpose: "content", max_tokens: 120, temperature: 0.2, source: "review_extension" }
);
// → "The customer loves the hoodie but found the delivery slow."
```

<a id="ai-embed"></a>

**`ai/embed`** - records `ai_instance.request`

```ts
utility.hook["ai/embed"](
    input: string | string[],
    options?: AiCallOptions
): Promise<AiEmbedResponse>
```

Returns the embeddings of one text or a list of texts, made with the embedding model of the instance.

- **Types:** [AiCallOptions](types.md#aicalloptions), [AiEmbedResponse](types.md#aiembedresponse)
- **Returns:** `{ embedding, usage, model, instance }` - `embedding` holds one array of numbers per text, in the order given.
- **Throws:** `ai_input_missing` - an empty list
- **Throws:** `ai_capability_missing` - the instance has no embedding model
- **Throws:** The instance, budget, rate limit and provider errors of `ai/chat`

Example:

```ts
// the embeddings of the titles of two pages, e.g. to find similar content - made with the embedding model of
// the instance, one array of numbers per text in the order given
const result = await utility.hook["ai/embed"](
    ["How to support the project", "Donate to hubsome"],
    { instance: "local", source: "related_pages" }
);
// → { embedding: [[0.0132, -0.0871, …], [0.0094, -0.0712, …]],
//     usage: { prompt_tokens: 11, completion_tokens: 0, total_tokens: 11 }, model: "nomic-embed-text", instance: "local" }
```

<a id="ai-instance-get"></a>

**`ai/instance/get`**

```ts
utility.hook["ai/instance/get"](code: string): Promise<AiInstancePublic | null>
```

Returns the active AI instance with the ID `code`, without its key and address.

- **Types:** [AiInstancePublic](types.md#aiinstancepublic)
- **Returns:** `{ code, name, type, model, capability, purpose, default, data_policy, restricted, allowed }`, or `null` for an unknown or inactive instance.
- **Note:** `allowed` tells whether the instance answers the caller: the user the listener, request or background job runs for, if any - one that is `restricted` answers chosen users only, see [ai.md](ai.md#restricting-an-instance-to-users).

Example:

```ts
// whether the instance an extension wants to use is there, answers the caller and can call tools - before offering
// a feature that needs it. null for an unknown or inactive instance
const instance = await utility.hook["ai/instance/get"]("local");
const toolsAvailable = Boolean(instance?.allowed && instance.capability.includes("tools"));
// → { code: "local", name: "Ollama", type: "openai_compatible", model: "qwen3:14b",
//     capability: ["tools", "json_schema", "embedding"], purpose: ["content"], default: true, data_policy: "local",
//     restricted: false, allowed: true }
```

<a id="ai-instance-list"></a>

**`ai/instance/list`**

```ts
utility.hook["ai/instance/list"](): Promise<AiInstancePublic[]>
```

Returns the active AI instances and what they are able to do, without their keys and addresses.

- **Types:** [AiInstancePublic](types.md#aiinstancepublic)
- **Returns:** One `{ code, name, type, model, capability, purpose, default, data_policy, restricted, allowed }` per active instance.
- **Note:** `restricted` and `allowed` are explained at `ai/instance/get`.

Example:

```ts
// the active instances that keep the content in the own infrastructure - e.g. for a call with personal data
const instance = await utility.hook["ai/instance/list"]();
const local = instance.filter(item => item.data_policy === "local").map(item => item.code);
// → [{ code: "local", name: "Ollama", type: "openai_compatible", model: "qwen3:14b", capability: [ … ],
//      purpose: ["content"], default: true, data_policy: "local", restricted: false, allowed: true }, { code: "claude", type: "anthropic", … }]
```

<a id="ai-stream"></a>

**`ai/stream`** - records `ai_instance.request`

```ts
utility.hook["ai/stream"](messages: AiMessage[], options?: AiStreamOptions): Promise<AiChatResponse>
```

Runs a chat like `ai/chat` whose answer arrives piece by piece: `options.on_text(delta)` gets the text as the model writes it, e.g. to hand it to the browser with `client.execute`. Returns the whole answer once it is complete.

- **Types:** [AiMessage](types.md#aimessage), [AiStreamOptions](types.md#aistreamoptions), [AiChatResponse](types.md#aichatresponse)
- **Returns:** The same object as `ai/chat`.
- **Throws:** The errors of `ai/chat`
- **Note:** The thoughts some models write first (`<think>`) are streamed as well.

Example:

```ts
// a listener of a chat box on the website: the answer appears while the model writes it - every piece goes to a
// function the theme defines on window (`window.chat.append`), the whole answer is returned at the end
export async function chatAnswer(question: string, listener: Context): Promise<void> {
    const result = await listener.hook["ai/stream"](
        [
            { role: "system", content: "You answer questions about the opening hours and the menu of the café." },
            { role: "user", content: question }
        ],
        {
            purpose: "assistant",
            locale: listener.locale.getCurrent(),
            source: "cafe_chat",
            on_text: delta => listener.client.execute("chat.append", delta)
        }
    );
    // → { message: { role: "assistant", content: "We are open from 8 to 18 …" }, tool_calls: [], finish_reason: "stop",
    //     usage: { … }, model: "qwen3:14b", instance: "local" }
    listener.client.execute("chat.done", result.message.content);
}
```

<a id="ai-structured"></a>

**`ai/structured`** - records `ai_instance.request`

```ts
utility.hook["ai/structured"]<T = unknown>(
    prompt: string,
    schema: Record<string, unknown>,
    options?: AiChatOptions & { schema_name?: string }
): Promise<T>
```

Returns the answer to `prompt` as a value of `schema`, a JSON schema or a zod schema. A model with the capability `json_schema` is held to it by the provider, any other is asked for it in the prompt; an answer that does not fit is asked for once more with what was wrong.

- **Types:** [AiChatOptions](types.md#aichatoptions)
- **Returns:** The value of the answer - parsed by the zod schema, or checked against the JSON schema.
- **Throws:** `ai_prompt_missing` - `prompt` is empty
- **Throws:** `ai_invalid_answer` - the second answer does not fit the schema either
- **Throws:** The errors of `ai/chat`
- **Note:** A JSON schema is checked for types, required properties, enums and the length of strings, also nested, and nothing more; for a full check pass a zod schema.
- **Note:** `options.schema_name` names the schema for the provider, `answer` by default.

Example:

```ts
// a teaser and three keywords for an event - the answer is checked against the schema and asked for once more
// when it does not fit
const result = await utility.hook["ai/structured"]<{ teaser: string; keyword: string[] }>(
    `Write a teaser of two sentences and three keywords for this event:\n${description}`,
    {
        type: "object",
        properties: {
            teaser: { type: "string", maxLength: 300 },
            keyword: { type: "array", items: { type: "string" } }
        },
        required: ["teaser", "keyword"]
    },
    { purpose: "content", locale: utility.locale.getCurrent(), source: "event_extension" }
);
// → { teaser: "Music, food and the longest evening of the year …", keyword: ["summer", "party", "garden"] }
```

<a id="ai-tool-register"></a>

**`ai/tool/register`**

```ts
utility.hook["ai/tool/register"](definition: AiToolDefinition): Promise<void>
```

Registers a tool the assistant of the backend may call, and with `mcp: true` the MCP server as well. Call it in the `init` of an extension: tools hold until the next boot. The keys are in [ai.md](ai.md#registering-tools).

- **Types:** [AiToolDefinition](types.md#aitooldefinition)
- **Throws:** A message naming the problem - `name` is no lower case name of 2 to 63 characters or is a tool of hubsome, `description` is empty, `parameters` is no JSON schema of the type `object`, `resource` is missing, `action` is not `create`, `read`, `update` or `delete`, or `run` is no function
- **Note:** Registering a name again replaces the tool.

Example:

```ts
// in the init of an extension: the assistant of the backend - and with mcp: true the MCP server - may create
// events. a user needs the permission to create items of event, and confirms the plan before it runs
await utility.hook["ai/tool/register"]({
    name: "event_create",
    description: "Creates an event with a title and the time it starts at",
    parameters: {
        type: "object",
        properties: {
            title: { type: "string" },
            starts_at: { type: "string", format: "date-time" }
        },
        required: ["title", "starts_at"]
    },
    resource: "event",
    action: "create",
    mcp: true,
    describe: argument => `Create the event "${argument.title}"`,
    run: async (argument, actor) => utility.hook["shared/create"]({ ...argument, created_by: actor.uuid }, "event")
});
// → nothing - the tool holds until the next boot
```

## Administration

[Users](#users) · [Roles](#roles) · [API keys](#api-keys) · [Webhooks](#webhooks) · [Mailboxes](#mailboxes) · [Scripts](#scripts) · [Cookies](#cookies) · [Settings](#settings) · [Themes](#themes) · [Backups](#backups) · [Export](#export) · [Import](#import) · [Setup](#setup)

### Users

The fields, the API and the events of users are in [resources.md](resources.md#users).

<a id="user-create"></a>

**`user/create`** - records `user.create`

```ts
utility.hook["user/create"](userData: UserInsert): Promise<User>
```

Creates an item of [Users](resources.md#users) from the fields given and returns it.

- **Types:** [UserInsert](types.md#userinsert), [User](types.md#user)

Example:

```ts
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
```

<a id="user-delete"></a>

**`user/delete`** - records `user.delete`

```ts
utility.hook["user/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a user by its uuid, with its passkeys, its two-factor authentication and its media.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item

Example:

```ts
// the user leaves - its passkeys, its two-factor authentication and its media are deleted with it
await utility.hook["user/delete"](userUuid);
// → nothing
```

<a id="user-update"></a>

**`user/update`** - records `user.update`

```ts
utility.hook["user/update"](userData: UserUpdate): Promise<User>
```

Saves a user, found by its `uuid`, and returns it. Pass the whole user: `gender_uuid`, `business_uuid` and `role_uuid` left out become empty and `active` becomes false.

- **Types:** [UserUpdate](types.md#userupdate), [User](types.md#user)
- **Note:** `config` is not saved, and the password stays as it is.

Example:

```ts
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
```

### Roles

The fields, the API and the events of roles are in [resources.md](resources.md#roles).

<a id="role-create"></a>

**`role/create`** - records `role.create`

```ts
utility.hook["role/create"](roleData: RoleInsert): Promise<Role>
```

Creates an item of [Roles](resources.md#roles) from the fields given and returns it.

- **Types:** [RoleInsert](types.md#roleinsert), [Role](types.md#role)
- **Throws:** `invalid role id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)

Example:

```ts
// a role without any component - role/update gives it the components of the backend it may open
const role = await utility.hook["role/create"]({
    code: "shop_manager",
    name: "Shop manager"
});
// → { uuid: "41de…", code: "shop_manager", name: "Shop manager", component: [], user: [], … }
```

<a id="role-delete"></a>

**`role/delete`** - records `role.delete`

```ts
utility.hook["role/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes an item of [Roles](resources.md#roles) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

Example:

```ts
await utility.hook["role/delete"](roleUuid);
// → nothing
```

<a id="role-update"></a>

**`role/update`** - records `role.update`

```ts
utility.hook["role/update"](roleData: RoleUpdate): Promise<Role>
```

Saves the `code`, the `name` and the components of a role, found by its `uuid`, and returns it. `component`, a list of uuids, replaces the components of the role: left out, the role keeps none.

- **Types:** [RoleUpdate](types.md#roleupdate), [Role](types.md#role)
- **Throws:** `invalid role id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)

Example:

```ts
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
```

### API keys

The fields, the API and the events of api keys are in [resources.md](resources.md#api-keys).

<a id="api-create"></a>

**`api/create`** - records `api.create`

```ts
utility.hook["api/create"](apiData: APIInsert): Promise<API>
```

Creates an API key and returns it. The key starts with the default configuration and inactive, unless `active` is given; the `config` given is ignored - change it with `api/update`.

- **Types:** [APIInsert](types.md#apiinsert), [API](types.md#api)
- **Throws:** `member_incomplete` - only one of `resource` and `resource_uuid` is given
- **Throws:** `member_resource_invalid` - `resource` is no member resource
- **Throws:** `member_admin` - a key that acts for a member can not be an admin key
- **Note:** Creates no token: that is `token/access/create`, which shows the token once.

Example:

```ts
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
```

<a id="api-delete"></a>

**`api/delete`** - records `api.delete`

```ts
utility.hook["api/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes an API key by its uuid, with its access tokens: requests with them are refused from then on.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Throws:** `can not find api with uuid …` - no key has this uuid

Example:

```ts
// the key and its access tokens - every request with one of them is refused from now on
await utility.hook["api/delete"](apiUuid);
// → nothing
```

<a id="api-update"></a>

**`api/update`** - records `api.update`

```ts
utility.hook["api/update"](apiData: APIUpdate): Promise<API>
```

Saves an API key, found by its `uuid`, and returns it. Pass the whole key: `config` is required, `description`, `rate_limit` and the member left out become empty and `active` becomes false.

- **Types:** [APIUpdate](types.md#apiupdate), [API](types.md#api)
- **Throws:** `member_incomplete` - only one of `resource` and `resource_uuid` is given
- **Throws:** `member_resource_invalid` - `resource` is no member resource
- **Throws:** `member_admin` - an admin key can not act for a member
- **Note:** The lists of items the key is limited to (`article`, `business`, `file`, `member`, `membership`, `page`, `post`, `role`, `user` and one per custom resource) are replaced: a list left out limits nothing any more. See [api.md](api.md#setting-up-a-key).

Example:

```ts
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
```

### Webhooks

The fields, the API and the events of webhooks are in [resources.md](resources.md#webhooks).

<a id="webhook-create"></a>

**`webhook/create`** - records `webhook.create`

```ts
utility.hook["webhook/create"](webhookData: WebhookInsert): Promise<Webhook>
```

Creates a webhook from the fields given, with a new secret, and returns it. `method` is `post` unless given; `event` lists event keys like `page.update`, `page.*` or `*`. See [integrations.md](integrations.md#webhooks).

- **Types:** [WebhookInsert](types.md#webhookinsert), [Webhook](types.md#webhook)
- **Throws:** A message naming the problem - no `name`, no `url` or one that does not start with `https://` or `http://`, an unknown `method`, or an invalid event key
- **Note:** The secret is not part of the item returned.

Example:

```ts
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
```

<a id="webhook-delete"></a>

**`webhook/delete`** - records `webhook.delete`

```ts
utility.hook["webhook/delete"](webhookUuid: ResourceUUID): Promise<void>
```

Deletes a webhook by its uuid, with the log of its deliveries.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Throws:** `can not find webhook with uuid …`

Example:

```ts
// the webhook and the log of its deliveries
await utility.hook["webhook/delete"](webhookUuid);
// → nothing
```

<a id="webhook-secret-regenerate"></a>

**`webhook/secret-regenerate`** - records `webhook.update`

```ts
utility.hook["webhook/secret-regenerate"](
    webhookUuid: ResourceUUID,
    updatedBy?: ResourceUUID | null
): Promise<string>
```

Replaces the secret of a webhook and returns the new one. Deliveries are signed with it at once.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `can not find webhook with uuid …`
- **Note:** Records the event `webhook.update` with `{ secret_regenerated: true }` as its data.

Example:

```ts
// a new secret, e.g. after the old one leaked - every delivery from now on is signed with it, so the receiving
// service needs it at once
const secret = await utility.hook["webhook/secret-regenerate"](webhookUuid, utility.session.getIssuer().uuid);
// → "Xk9…" - a token of 32 characters, the only time the secret is shown in full
```

<a id="webhook-test"></a>

**`webhook/test`**

```ts
utility.hook["webhook/test"](
    webhookUuid: ResourceUUID,
    createdBy?: ResourceUUID | null
): Promise<{
    success: boolean;
    status: number | null;
    error: string | null;
    attempt: number;
    duration: number | null;
}>
```

Sends the event `webhook.test` to a webhook once, without retries, also when it is inactive or did not subscribe to it, and returns how the delivery went. The delivery is logged like every other one.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Returns:** `success` for a 2xx answer, `status` the HTTP status or `null`, `error` the reason of a failure.
- **Throws:** `item not found in cache` - no webhook has this uuid

Example:

```ts
// a delivery of the event webhook.test, to see whether the receiving service answers - once, without retries
const result = await utility.hook["webhook/test"](webhookUuid, utility.session.getIssuer().uuid);
if (!result.success) {
    console.log(`the webhook failed with ${result.status ?? "no answer"}: ${result.error}`);
}
// → { success: true, status: 200, error: null, attempt: 1, duration: 184 }
```

<a id="webhook-update"></a>

**`webhook/update`** - records `webhook.update`

```ts
utility.hook["webhook/update"](webhookData: WebhookUpdate): Promise<Webhook>
```

Saves an item of [Webhooks](resources.md#webhooks), found by its `uuid`, and returns it. Pass the whole item: a field left out is emptied or set to its default.

- **Types:** [WebhookUpdate](types.md#webhookupdate), [Webhook](types.md#webhook)

Example:

```ts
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
```

### Mailboxes

The fields, the API and the events of mailboxes are in [resources.md](resources.md#mailboxes).

<a id="mailbox-create"></a>

**`mailbox/create`** - records `mailbox.create`

```ts
utility.hook["mailbox/create"](mailboxData: MailboxInsert): Promise<Mailbox>
```

Creates a mailbox from the fields given and returns it. The password is stored encrypted.

- **Types:** [MailboxInsert](types.md#mailboxinsert), [Mailbox](types.md#mailbox)
- **Note:** `default: true` does not take the default from the current default mailbox; set the default with `mailbox/update`, which does.

Example:

```ts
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
```

<a id="mailbox-delete"></a>

**`mailbox/delete`** - records `mailbox.delete`

```ts
utility.hook["mailbox/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a mailbox by its uuid. If it was the default, another mailbox becomes the default.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `in_use` - a relation field with `on_delete: restrict` points at the item
- **Throws:** `at least one other mailbox needs to be defined to become the default one` - it is the last mailbox
- **Throws:** `can not find mailbox data in cache` - no mailbox has this uuid

Example:

```ts
// if it was the default mailbox, another one becomes the default - the last mailbox can not be deleted
await utility.hook["mailbox/delete"](mailboxUuid);
// → nothing
```

<a id="mailbox-update"></a>

**`mailbox/update`** - records `mailbox.update`

```ts
utility.hook["mailbox/update"](mailboxData: MailboxUpdate): Promise<Mailbox>
```

Saves a mailbox, found by its `uuid`, and returns it. Pass the whole mailbox: fields left out are reset - no `password` removes the stored one, `port` becomes 465, `secure` true and `active` false.

- **Types:** [MailboxUpdate](types.md#mailboxupdate), [Mailbox](types.md#mailbox)
- **Note:** `default: true` takes the default from the other mailbox; while there is no default mailbox, this one becomes it.

Example:

```ts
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
```

### Scripts

The fields, the API and the events of scripts are in [resources.md](resources.md#scripts).

<a id="script-create"></a>

**`script/create`** - records `script.create`

```ts
utility.hook["script/create"](scriptData: ScriptInsert): Promise<Script>
```

Creates a script from the fields given and returns it. Its cookies and pages are set with `script/update`.

- **Types:** [ScriptInsert](types.md#scriptinsert), [Script](types.md#script)
- **Throws:** `invalid script id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)

Example:

```ts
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
```

<a id="script-delete"></a>

**`script/delete`** - records `script.delete`

```ts
utility.hook["script/delete"](scriptUuid: ResourceUUID): Promise<void>
```

Deletes an item of [Scripts](resources.md#scripts) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

Example:

```ts
await utility.hook["script/delete"](scriptUuid);
// → nothing
```

<a id="script-update"></a>

**`script/update`** - records `script.update`

```ts
utility.hook["script/update"](scriptData: ScriptUpdate): Promise<Script>
```

Saves a script, found by its `uuid`, and returns it. Pass the whole script: `description` left out becomes empty and `active` false; `cookie` and `page`, lists of uuids, replace the cookies and pages of the script - left out, it has none.

- **Types:** [ScriptUpdate](types.md#scriptupdate), [Script](types.md#script)
- **Throws:** `invalid script id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)

Example:

```ts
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
```

### Cookies

The fields, the API and the events of cookies are in [resources.md](resources.md#cookies).

<a id="cookie-consent"></a>

**`cookie/consent`**

```ts
utility.hook["cookie/consent"](sessionId: SessionId, cookieArray: ResourceUUID[]): Promise<void>
```

Saves the cookie choice of the session `sessionId`: its consent becomes the uuids of `cookieArray` that are offered (active), plus every required cookie, and the choice counts as made. The session has it at once; the scripts follow on the next render. See [integrations.md](integrations.md#consent).

- **Types:** [SessionId](types.md#sessionid), [ResourceUUID](types.md#resourceuuid)
- **Throws:** `no session data found` - there is no session with this id

Example:

```ts
// a banner of a theme: the visitor of the session agreed to the cookies of the type functional - the required
// cookies are added by the hook, cookies that are not active are left out
const cookie = utility.hook["cache/get-resource"]<Cookie>("cookie") ?? [];
const chosen = cookie.filter(item => item.active && item.type === "functional").map(item => item.uuid);
await utility.hook["cookie/consent"](utility.session.id, chosen);
// → nothing - the session has the choice at once, the scripts follow on the next page
```

<a id="cookie-create"></a>

**`cookie/create`** - records `cookie.create`

```ts
utility.hook["cookie/create"](cookieData: CookieInsert): Promise<Cookie>
```

Creates an item of [Cookies](resources.md#cookies) from the fields given and returns it.

- **Types:** [CookieInsert](types.md#cookieinsert), [Cookie](types.md#cookie)
- **Throws:** `invalid cookie id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)

Example:

```ts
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
```

<a id="cookie-delete"></a>

**`cookie/delete`** - records `cookie.delete`

```ts
utility.hook["cookie/delete"](cookieUuid: ResourceUUID): Promise<void>
```

Deletes an item of [Cookies](resources.md#cookies) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

Example:

```ts
await utility.hook["cookie/delete"](cookieUuid);
// → nothing
```

<a id="cookie-update"></a>

**`cookie/update`** - records `cookie.update`

```ts
utility.hook["cookie/update"](cookieData: CookieUpdate): Promise<Cookie>
```

Saves a cookie, found by its `uuid`, and returns it. Pass the whole cookie: `description` and `business_uuid` left out become empty, `necessary` and `active` become false.

- **Types:** [CookieUpdate](types.md#cookieupdate), [Cookie](types.md#cookie)
- **Throws:** `invalid cookie id <code>: …` - `code` breaks the rules of an ID or is taken, see [IDs](content.md#ids)
- **Throws:** `invalid type …` - `type` is not `essential`, `functional`, `performance` or `marketing`

Example:

```ts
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
```

### Settings

The fields, the API and the events of settings are in [resources.md](resources.md#settings).

<a id="setting-core-update-access"></a>

**`setting/core/update-access`** - records `setting.update`

```ts
utility.hook["setting/core/update-access"](
    accessData: SettingCoreAccess,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreAccess>
```

Replaces the access settings - `frontend.member`, `backend.user` and `private` (the private mode and its passwords) - with `accessData` and returns them.

- **Types:** [SettingCoreAccess](types.md#settingcoreaccess), [ResourceUUID](types.md#resourceuuid)
- **Note:** Pass the whole setting. The passwords of the private mode are given in plain text and stored encrypted; the objects in `accessData.private.password` are changed in place.

Example:

```ts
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
```

<a id="setting-core-update-article"></a>

**`setting/core/update-article`** - records `setting.update`

```ts
utility.hook["setting/core/update-article"](
    articleData: SettingCoreArticle,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreArticle>
```

Saves the article settings and returns them - for now whether variants inherit from their parent (`relationship.parent.inherit` and `overwrite`, both on for inheritance). The articles in the cache are rebuilt with it.

- **Types:** [SettingCoreArticle](types.md#settingcorearticle), [ResourceUUID](types.md#resourceuuid)
- **Throws:** `the article settings need relationship.parent.inherit and relationship.parent.overwrite as true or false`

Example:

```ts
// variants no longer take over what they leave empty from their parent article
const article = await utility.hook["setting/core/update-article"](
    { relationship: { parent: { inherit: false, overwrite: false } } },
    utility.session.getIssuer().uuid
);
// → { relationship: { parent: { inherit: false, overwrite: false } } }
```

<a id="setting-core-update-backup"></a>

**`setting/core/update-backup`** - records `setting.update`

```ts
utility.hook["setting/core/update-backup"](
    input: Partial<Omit<SettingCoreBackup, "target">> & { target?: Record<string, any>[] | null },
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreBackup>
```

Saves the plan of the backups, laid over what is stored: `active`, `schedule` (`interval`, `time`, `weekday`, `day`), `keep`, `content`, `password` (the passphrase of the keys), `notify` and `target` - given, it replaces the whole list. See [operations.md](operations.md#the-plan-of-the-backups).

- **Types:** [SettingCoreBackup](types.md#settingcorebackup), [ResourceUUID](types.md#resourceuuid)
- **Returns:** The setting, its secrets encrypted.
- **Throws:** `backup_invalid` (422) - with what does not fit
- **Note:** A secret that is left out stays as it is stored, an empty text takes it out.
- **Note:** A plan that is switched on or moved waits for its next time.

<a id="setting-core-update-brand"></a>

**`setting/core/update-brand`** - records `setting.update`

```ts
utility.hook["setting/core/update-brand"](brandData: SettingCoreBrand): Promise<SettingCoreBrand>
```

Sets the business of the brand to `brandData.business.uuid` (or `null`) and returns the brand settings.

- **Types:** [SettingCoreBrand](types.md#settingcorebrand)

Example:

```ts
// the business the website belongs to - its name and address are the brand of the website
const brand = await utility.hook["setting/core/update-brand"]({ business: { uuid: businessUuid } });
// → { business: { uuid: "…" } }
```

<a id="setting-core-update-csp"></a>

**`setting/core/update-csp`** - records `setting.update`

```ts
utility.hook["setting/core/update-csp"](
    csp: Partial<NonNullable<SettingCoreSecurity["csp"]>>,
    updatedBy?: ResourceUUID | null
): Promise<NonNullable<SettingCoreSecurity["csp"]>>
```

Sets the content security policy of the `backend` and the website (`frontend`): `off`, `report` or `enforce`. See [operations.md](operations.md#content-security-policy).

- **Types:** [SettingCoreSecurity](types.md#settingcoresecurity), [ResourceUUID](types.md#resourceuuid)
- **Returns:** The setting.
- **Throws:** `csp_invalid` (422)
- **Note:** It empties the list of what browsers reported.

<a id="setting-core-update-image"></a>

**`setting/core/update-image`** - records `setting.update`

```ts
utility.hook["setting/core/update-image"](
    sizeData: SettingCoreImage["size"],
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreImage["size"]>
```

Replaces the media sizes with `sizeData` and creates the sized versions of every image of the media again. A size no longer in the list loses its files. Returns the sizes.

- **Types:** [SettingCoreImage](types.md#settingcoreimage), [ResourceUUID](types.md#resourceuuid)
- **Throws:** `at least one media size must be defined`
- **Throws:** `a name must be defined for every media size`, `the media size name … is defined more than once`
- **Throws:** `either a width or a height must be defined for media size …`
- **Note:** The hook waits until every image is done, which takes long for a large media library. An image that fails is logged and skipped.

Example:

```ts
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
```

<a id="setting-core-update-invoice"></a>

**`setting/core/update-invoice`** - records `setting.update`

```ts
utility.hook["setting/core/update-invoice"](
    invoice: SettingCoreInvoice,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreInvoice>
```

Saves the settings of the invoices: `automatic`, `reference` (a sequence of its own, with the variables of the order numbers), `business` (`{ uuid }` of the business that writes them, null for the business of the brand), `due_days` and `note`.

- **Types:** [SettingCoreInvoice](types.md#settingcoreinvoice), [ResourceUUID](types.md#resourceuuid)
- **Returns:** The setting.
- **Throws:** `invoice_pattern_invalid`, `invoice_next_invalid`, `invoice_digits_invalid`, `invoice_reset_invalid` (422) - the numbers
- **Throws:** `invoice_business_invalid` (422) - `business.uuid` is no business of the instance
- **Throws:** `invoice_due_invalid`, `invoice_note_invalid` (422)
- **Note:** Invoices that were made keep what they say.

<a id="setting-core-update-language"></a>

**`setting/core/update-language`** - records `setting.update`

```ts
utility.hook["setting/core/update-language"](
    languageData: SettingCoreLanguageRaw
): Promise<SettingCoreLanguage>
```

Replaces the language settings: `available`, the uuids of the countries whose languages the website offers (the first one is the default), and `method` (`parameter` or `session`). A new language gets its column of translations; the caches are rebuilt.

- **Types:** [SettingCoreLanguageRaw](types.md#settingcorelanguageraw), [SettingCoreLanguage](types.md#settingcorelanguage)
- **Returns:** The settings with the countries in place of their uuids.

Example:

```ts
// the website in german and english, german the default - the language is the first part of every address
// (`/en/about`)
const country = utility.hook["cache/get-resource"]<Country>("country") ?? [];
const available = ["DE", "GB"]
    .map(code => country.find(item => item.iso_code_a2 === code)?.uuid)
    .filter((uuid): uuid is ResourceUUID => Boolean(uuid));
const language = await utility.hook["setting/core/update-language"]({ available, method: "parameter" });
// → { available: [{ iso_code_a2: "DE", language: "de", … }, { iso_code_a2: "GB", … }], method: "parameter" }
```

<a id="setting-core-update-link"></a>

**`setting/core/update-link`** - records `setting.update`

```ts
utility.hook["setting/core/update-link"](linkData: SettingCoreLink): Promise<SettingCoreLink>
```

Replaces the address settings - `root.name`, `root.url` and `backend.namespace`, the first part of every address of the backend - and returns them. A new namespace takes effect at once: the backend moves to it.

- **Types:** [SettingCoreLink](types.md#settingcorelink)
- **Throws:** `invalid empty value`, `invalid character`, `reserved`, `… with slug … already exists` - `backend.namespace` is empty, holds spaces, `,`, `_`, `/`, `.`, umlauts or `ß`, or is taken
- **Note:** `root.url` is stored as given, without a check.

Example:

```ts
// the name and the address of the website, and the backend under /admin - the backend moves there at once
const link = await utility.hook["setting/core/update-link"]({
    root: { name: "Example Club", url: "https://www.example.com" },
    backend: { namespace: "admin" }
});
// → { root: { name: "Example Club", url: "https://www.example.com" }, backend: { namespace: "admin" } }
```

<a id="setting-core-update-linkage"></a>

**`setting/core/update-linkage`** - records `setting.update`

```ts
utility.hook["setting/core/update-linkage"](
    linkageData: SettingCoreLinkageRaw,
    updatedby: ResourceUUID
): Promise<{ linkage: SettingCoreLinkage; token_created: LinkageClientTokenCreated[] }>
```

Replaces the linkage settings: `client`, the instances that read from this one (`domain`, `api_uuid`, `active`), and `server`, the instances this one reads from (`domain`, `token`, `active`). A new client, or one moved to another API key, gets a new access token of that key; the token of a removed or moved client is deleted. See [integrations.md](integrations.md#linkage-between-instances).

- **Types:** [SettingCoreLinkageRaw](types.md#settingcorelinkageraw), [ResourceUUID](types.md#resourceuuid), [SettingCoreLinkage](types.md#settingcorelinkage), [LinkageClientTokenCreated](types.md#linkageclienttokencreated)
- **Returns:** `linkage`, the stored settings, and `token_created`, one `{ domain, token_uuid, token }` per new token - the only time it is shown in plain text.

Example:

```ts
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
```

<a id="setting-core-update-maintenance"></a>

**`setting/core/update-maintenance`** - records `setting.update`

```ts
utility.hook["setting/core/update-maintenance"](
    maintenance: SettingCoreStatus["maintenance"],
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreStatus["maintenance"]>
```

Switches the maintenance mode of the website on or off and returns it (`{ active, message }`). On, every address of the website answers 503 with the view `maintenance` of the theme; users signed in to the backend, the backend, the API and the MCP server are not affected.

- **Types:** [SettingCoreStatus](types.md#settingcorestatus), [ResourceUUID](types.md#resourceuuid)
- **Throws:** `the maintenance mode needs active as true or false`
- **Throws:** `the message of the maintenance mode must be a text`

Example:

```ts
// the website answers 503 with the view maintenance of the theme - signed in to the backend, it stays visible
const maintenance = await utility.hook["setting/core/update-maintenance"](
    { active: true, message: "We are moving to a new server and are back at 14:00." },
    utility.session.getIssuer().uuid
);
// → { active: true, message: "We are moving to a new server and are back at 14:00." }
```

<a id="setting-core-update-order"></a>

**`setting/core/update-order`** - records `setting.update`

```ts
utility.hook["setting/core/update-order"](
    order: SettingCoreOrder,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreOrder>
```

Saves the settings of the orders: `reference` (`pattern` - a template with `{{number}}` and the date of the order, e.g. `SHOP-{{year}}-{{number}}`; `next`, `digits`, and `reset` - `never`, `year` or `month`, when the number starts at 1 again) and `mail` (`customer` - the buyer gets the mails of an order, `notify` - an address that gets a copy of every new order, or null).

- **Types:** [SettingCoreOrder](types.md#settingcoreorder), [ResourceUUID](types.md#resourceuuid)
- **Returns:** The settings of the orders.
- **Throws:** 422 `order_pattern_invalid` - a pattern that can not be rendered, or longer than 80 characters or with spaces once rendered
- **Throws:** 422 `order_next_invalid`, `order_digits_invalid`, `order_reset_invalid`, `order_notify_invalid` or `invalid_body` - a value that is not valid
- **Note:** The variables of the pattern: `number` (padded to the digits - without it, the number is put at the end), `year`, `year_short`, `month`, `day`, `quarter`, `week`, `week_year` - the date of the order in the time zone of the instance. See [commerce.md](commerce.md#order-numbers).
- **Note:** `next` holds for the year or month it is saved in. A next number an order already has is skipped when it is taken, so setting the counter back does not make two orders with the same number.

Example:

```ts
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
```

<a id="setting-core-update-router"></a>

**`setting/core/update-router`** - records `setting.update`

```ts
utility.hook["setting/core/update-router"](
    routerData: SettingCoreRouter,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreRouter>
```

Replaces the redirects of the website (`setting.core.router`: `routes`, `active`, `automatic`) and returns them. Every redirect is checked and tidied: a path of the website as source, a path or an `http(s)://` address as target, the status 301, 302, 307 or 308.

- **Types:** [SettingCoreRouter](types.md#settingcorerouter), [ResourceUUID](types.md#resourceuuid)
- **Throws:** StatusError 422 `invalid_body`, `redirect_source_missing`, `redirect_source_invalid`, `redirect_source_reserved`, `redirect_target_missing`, `redirect_target_invalid`, `redirect_status_invalid` - a redirect that is not valid
- **Throws:** StatusError 422 `redirect_duplicate` - two redirects at the same source
- **Throws:** StatusError 422 `redirect_loop` - a redirect to itself, or redirects that lead in a circle
- **Note:** hubsome adds and removes the automatic redirects (`automatic: true`) itself when an address changes, with this hook - an extension leaves them as they are.

Example:

```ts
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
```

<a id="setting-core-update-seo"></a>

**`setting/core/update-seo`** - records `setting.update`

```ts
utility.hook["setting/core/update-seo"](
    seoData: SettingCoreSEO,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreSEO>
```

Replaces the SEO settings with `seoData` and returns them.

- **Types:** [SettingCoreSEO](types.md#settingcoreseo), [ResourceUUID](types.md#resourceuuid)

Example:

```ts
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
```

<a id="setting-core-update-social"></a>

**`setting/core/update-social`** - records `setting.update`

```ts
utility.hook["setting/core/update-social"](
    socialData: SettingCoreSocial
): Promise<SettingCoreSocial>
```

Replaces the social media settings with `socialData` and returns them.

- **Types:** [SettingCoreSocial](types.md#settingcoresocial)

Example:

```ts
// the profiles of the website - every one of them is passed
const social = await utility.hook["setting/core/update-social"]({
    facebook: { url: "https://www.facebook.com/exampleclub" },
    linkedin: { url: "https://www.linkedin.com/company/exampleclub" },
    youtube: { url: "https://www.youtube.com/@exampleclub" },
    website: { url: "https://www.example.com" }
});
// → { facebook: { url: "https://www.facebook.com/exampleclub" }, … }
```

<a id="setting-theme-update-config"></a>

**`setting/theme/update-config`** - records `setting.update`

```ts
utility.hook["setting/theme/update-config"](
    data: Record<string, ThemeConfigValue>
): Promise<ThemeConfigValues>
```

Changes the values of the options of the active theme given (`setting.custom` of its `config.json`), keeps the others and returns the values of every option. `null` sets an option back to its default. The next page shows them as `theme.config.<key>`, see [themes.md](themes.md#options-of-a-theme).

- **Types:** [ThemeConfigValue](types.md#themeconfigvalue), [ThemeConfigValues](types.md#themeconfigvalues)
- **Throws:** `the theme has no option …`
- **Throws:** `the option … of the theme does not take this value`

Example:

```ts
// two options of the active theme - `font` goes back to the default of the theme, the options not given stay
const themeConfig = await utility.hook["setting/theme/update-config"]({
    accent: "#0d9488",
    font: null
});
// → { headline: "Welcome", accent: "#0d9488", font: "Inter", show_search: true }
```

<a id="setting-theme-update-consent"></a>

**`setting/theme/update-consent`** - records `setting.update`

```ts
utility.hook["setting/theme/update-consent"](
    data: Partial<SettingThemeConsent>
): Promise<SettingThemeConsent>
```

Changes the settings of the cookie banner given - `banner` (`theme`, `on`, `off`), `title`, `description`, `privacy_url` - keeps the others and returns them. An empty text is stored as `null`. The banner of the next page follows them, see [integrations.md](integrations.md#the-cookie-banner-of-hubsome).

- **Types:** [SettingThemeConsent](types.md#settingthemeconsent)
- **Throws:** `the cookie banner is one of …`
- **Throws:** `the heading of the cookie banner has at most 200 characters`
- **Throws:** `the text of the cookie banner has at most 2000 characters`
- **Throws:** `the privacy policy is an address of the website (starting with /) or one with http or https`

Example:

```ts
// the cookie banner of hubsome is always shown, with a link to the privacy policy - only what is given changes,
// `title` and `description` stay as they are
const consent = await utility.hook["setting/theme/update-consent"]({
    banner: "on",
    privacy_url: "/privacy"
});
// → { banner: "on", title: null, description: null, privacy_url: "/privacy" }
```

<a id="setting-theme-update-editor"></a>

**`setting/theme/update-editor`** - records `setting.update`

```ts
utility.hook["setting/theme/update-editor"](
    data: Partial<SettingThemeEditor>
): Promise<SettingThemeEditor>
```

Changes the editor settings given - `class_prefix`, `max_depth`, `default_styles` - keeps the others and returns them. A new class prefix compiles the content of pages, posts and templates again.

- **Types:** [SettingThemeEditor](types.md#settingthemeeditor)
- **Throws:** `the prefix of the classes holds lowercase letters, digits, - and _ only`
- **Throws:** `the depth of nesting is a whole number from 1 to …`
- **Throws:** `the basic styles of the cards are one of …`

Example:

```ts
// the cards of the editor get the classes `club-…` and may be nested two levels - a new prefix compiles the
// content of the pages, posts and templates again
const editor = await utility.hook["setting/theme/update-editor"]({
    class_prefix: "club-",
    max_depth: 2
});
// → { class_prefix: "club-", max_depth: 2, default_styles: "theme" }
```

<a id="setting-theme-update-view-mapping"></a>

**`setting/theme/update-view-mapping`** - records `setting.update`

```ts
utility.hook["setting/theme/update-view-mapping"](
    viewMappingData: SettingThemeView["mapping"],
    type: "view" | "layout"
): Promise<SettingThemeView>
```

Replaces the mappings of `type` (`view` or `layout`) with `viewMappingData`, one `{ type, tag_uuid, view }` per tag, keeps the mappings of the other type and returns the view settings. See [themes.md](themes.md#which-view-renders-a-page).

- **Types:** [SettingThemeView](types.md#settingthemeview)
- **Note:** Pass the complete list of that type. Without `type` the list replaces every mapping.

Example:

```ts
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
```

### Themes

The fields, the API and the events of themes are in [resources.md](resources.md#themes).

<a id="theme-set-active"></a>

**`theme/set-active`** - records `theme.update`

```ts
utility.hook["theme/set-active"](themeUuid: ResourceUUID): Promise<void>
```

Makes the theme `themeUuid` the active one and every other inactive, then reads its `config.json` and its extensions and rebuilds the caches, the template engine and the sessions.

- **Types:** [ResourceUUID](types.md#resourceuuid)

Example:

```ts
// switches the website to another theme - its config.json and extensions are read, the caches, the template
// engine and the sessions are built again
const theme = utility.hook["cache/get-resource-by-key"]<Theme>("theme", "name", "Default theme");
await utility.hook["theme/set-active"](theme.uuid);
// → nothing
```

### Backups

The fields, the API and the events of backups are in [resources.md](resources.md#backups).

<a id="backup-create"></a>

**`backup/create`** - records `backup.create`

```ts
utility.hook["backup/create"](backupData: BackupInsert): Promise<Backup>
```

Writes a backup of the whole database except the sessions to `content/backup/<name>.json`, lists the file under Files as a file of the kind backup and returns the backup. See [operations.md](operations.md#backups).

- **Types:** [BackupInsert](types.md#backupinsert), [Backup](types.md#backup)
- **Throws:** `invalid file name …` - `name` holds `/` or `\` or is empty
- **Note:** `name` is the current time unless given; `uuid` and `file_uuid` are set by the hook.
- **Note:** `resource` is stored with the backup but does not limit what is backed up.

Example:

```ts
// a backup of the whole database before an update, written to content/backup/before-update.json - `file_uuid`
// is set by the hook
const backup = await utility.hook["backup/create"]({
    name: "before-update",
    file_uuid: "",
    created_by: utility.session.getIssuer().uuid
});
// → { uuid: "0a4c…", name: "before-update", file_uuid: "5d21…", created_at: …, … }
```

<a id="backup-delete"></a>

**`backup/delete`** - records `backup.delete`

```ts
utility.hook["backup/delete"](backupUuid: ResourceUUID): Promise<void>
```

Deletes a backup by its uuid, with its file.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `backup with uuid … not found` - no backup has this uuid

Example:

```ts
// the backup and its file
await utility.hook["backup/delete"](backupUuid);
// → nothing
```

<a id="backup-restore"></a>

**`backup/restore`** - records `backup.restore`

```ts
utility.hook["backup/restore"](
    backupData: BackupDataset,
    options?: {
        ignore_unknown_fields?: boolean;
        mode?: "overwrite" | "merge";
        clear_timestamp?: boolean;
        passphrase?: string | null;
    }
): Promise<void>
```

Restores `backupData`, the content of a backup file: creates the custom resources and fields of the backup that are missing, inserts its records table by table, then encrypts every encrypted value again with the key of this instance and rebuilds the caches.

- **Types:** [BackupDataset](types.md#backupdataset)
- **Throws:** `the backup needs its passphrase …` - its keys are not in the keyring and `options.passphrase` is missing
- **Throws:** `the backup needs the key(s) …` - the keys are still missing, e.g. the backup was downloaded without them
- **Note:** `mode`: `merge` (default) keeps what exists and inserts the missing records - unlike the `merge` of `page/initialize`, it changes no property of an existing one; `overwrite` empties every table of the backup first and, unless `ignore_unknown_fields`, deletes its fields. `ignore_unknown_fields` leaves out properties of fields this instance lacks instead of creating the fields. `clear_timestamp` sets `created_at` and `updated_at` to now.
- **Note:** A record that can not be inserted, e.g. one that exists already, is skipped without an error. Every record keeps its `created_by` and `updated_by`, also when this instance does not have that user or member; only a custom resource created on the way names `backup_restore`. See [operations.md](operations.md#backups) and [secrets.md](secrets.md#backups-and-keys).
- **Note:** The event names the restore, not a backup: its `resource_uuid` is new each time, its data holds `backup_created_at`, the options and `restored`, the number of records inserted per resource.

Example:

```ts
// restores a backup file over the data there is: what exists is kept, the records of the backup are added
const file = path.join(utility.core.app.backup.path_absolute, "before-update.json");
const backupData = JSON.parse(await fs.readFile(file, "utf8")) as BackupDataset;
await utility.hook["backup/restore"](backupData, {
    mode: "merge",
    ignore_unknown_fields: false,
    clear_timestamp: false,
    // only for a backup downloaded with its keys
    passphrase: null
});
// → nothing - a record that exists already is skipped
```

<a id="backup-run"></a>

**`backup/run`**

```ts
utility.hook["backup/run"](
    options?: { created_by?: ResourceUUID | null }
): Promise<BackupRun | null>
```

Makes a backup as the plan of the settings does (`core.backup`): on the instance, at every active target, and deletes the oldest ones beyond what is kept. See [operations.md](operations.md#the-plan-of-the-backups).

- **Types:** [ResourceUUID](types.md#resourceuuid), [BackupRun](types.md#backuprun)
- **Returns:** `{ at, status, error }` once it is done - `status` is `error` when the backup or one of the targets failed, `error` names them.
- **Throws:** `backup_running` (409) - one is being made already
- **Note:** A target that fails does not stop the others. With `notify` in the settings, a mail tells about it.
- **Note:** It takes as long as the uploads: do not wait for it in a request of a visitor.

<a id="backup-target-test"></a>

**`backup/target/test`**

```ts
utility.hook["backup/target/test"](targetUuid: ResourceUUID): Promise<void>
```

Checks a target of the backups by its uuid: writes a small file there, finds it in the list and deletes it again.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `not_found` (404) - no such target in the settings
- **Throws:** `backup_target_failed` (502) - with what the storage answered

### Export

<a id="export-resource-create"></a>

**`export/resource/create`**

```ts
utility.hook["export/resource/create"](
    uuidArray: ResourceUUID[],
    resource: ResourceIdentifier,
    properties: TableColumnDefinition[],
    options: ResourceExportOptions
): Promise<Buffer>
```

Exports the items with the uuids `uuidArray` of `resource`, read from the cache, as a file in `options.format` (`xlsx`, `csv` or `json`) and returns its content. `properties` are the columns as `{ id, name }`: `id` the property, `name` the header.

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier), [TableColumnDefinition](types.md#tablecolumndefinition), [ResourceExportOptions](types.md#resourceexportoptions)
- **Returns:** The content of the file.
- **Throws:** `resource uuid input must be of type array`
- **Throws:** `invalid format …` - `options.format` is none of the three
- **Note:** `options.text_format` (`markdown`, `html` or `plain`) converts every text value. `options.data_format: "raw"` throws for an unknown uuid and keeps only the properties the first item has; the default skips unknown uuids.
- **Note:** `json` keeps only the properties of `properties`.

Example:

```ts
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
```

### Import

<a id="import-resource-create"></a>

**`import/resource/create`**

```ts
utility.hook["import/resource/create"](importUuid: string, userUuid: ResourceUUID): Promise<void>
```

Imports the rows of the import `importUuid` from `import/resource/validate`: a row with the `uuid` of an item, or for articles and businesses its `reference_number`, updates that item; any other row creates an item and needs every required column. For an existing item the addresses of `media` are downloaded and stored as its avatar.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `uuid … not found in import queue` - no import has this uuid, or it was imported already
- **Note:** A row that fails is skipped without an error; the import is dropped afterwards.
- **Note:** The rows are written without the hooks of the resource, so they record no events. `created_by` of a created item is `import`.

Example:

```ts
// imports the rows of import/resource/validate: a row with the uuid or the reference number of an article
// updates it, any other row creates one - a row that fails is skipped
await utility.hook["import/resource/create"](importUuid, utility.session.getIssuer().uuid);
// → nothing
```

<a id="import-resource-validate"></a>

**`import/resource/validate`**

```ts
utility.hook["import/resource/validate"](
    buffer: Buffer,
    resource: ResourceIdentifier
): Promise<{
    uuid: string;
    resource: ResourceIdentifier;
    column: string[];
    data: Record<string, any>[];
}>
```

Reads the first worksheet of the `.xlsx` file `buffer` for `resource` and keeps it as an import for `import/resource/create`. Every header carries its format in brackets (`title[format:html]`, `content[format:md]`, `media[format:url,type:avatar]`); columns that are no property or field of the resource are left out, Markdown is converted to HTML. See [operations.md](operations.md#import-and-export).

- **Types:** [ResourceIdentifier](types.md#resourceidentifier)
- **Returns:** The import: `uuid` to pass to `import/resource/create`, the columns taken and one object per row.
- **Throws:** `can not find worksheet`
- **Throws:** `can not detect column format` - a header without its format
- **Throws:** `no datasets to import` - no column is a property or field of the resource
- **Note:** The import is kept in memory: a restart drops it.

Example:

```ts
// reads an excel file of articles - every header carries its format, e.g. `name[format:text]` or
// `description[format:md]`. the rows are kept until import/resource/create imports them
const buffer = await fs.readFile(path.join(utility.core.app.temporary.path_absolute, "article.xlsx"));
const result = await utility.hook["import/resource/validate"](buffer, "article");
// → { uuid: "7c0b…", resource: "article", column: ["reference_number", "name", "price_sales"],
//     data: [{ reference_number: "A-100", name: "Hoodie", price_sales: 49 }, …] }
```

### Setup

<a id="setup-complete"></a>

**`setup/complete`**

```ts
utility.hook["setup/complete"](): Promise<boolean>
```

Checks that the setup is done - a user, a default mailbox, the available languages, the name and address of the website, the address and the language confirmed - and marks it complete. A completed setup stays completed.

- **Returns:** `true`.
- **Throws:** `no user defined`, `no default mailbox defined`, `no default language defined`, `invalid root data`, `address not confirmed`, `language not confirmed` - the first step missing

Example:

```ts
// after an installation that set up a user, a default mailbox, the languages and the address by itself -
// throws with the first step that is missing
const complete = await utility.hook["setup/complete"]();
// → true
```

<a id="setup-confirm"></a>

**`setup/confirm`**

```ts
utility.hook["setup/confirm"](step: "link" | "language"): Promise<void>
```

Notes that the address (`link`) or the language (`language`) of the setup was confirmed - both are filled in before the setup (`APP_URL`, the default language), and `setup/complete` requires them confirmed. For a theme that runs a setup of its own instead of hubsome's.

- **Returns:** Nothing.
- **Throws:** `invalid setup step` - neither `link` nor `language`
- **Throws:** `the setup is already complete`

Example:

```ts
// a setup of the theme: the address and the language hubsome filled in were looked at and kept
await utility.hook["setup/confirm"]("link");
await utility.hook["setup/confirm"]("language");
```

## System and utilities

[Events](#events) · [Schedule jobs](#schedule-jobs) · [Background jobs](#background-jobs) · [Reading resources](#reading-resources) · [Barcodes and QR codes](#barcodes-and-qr-codes) · [Screenshots](#screenshots) · [Utilities](#utilities)

### Events

The fields, the API and the events of events are in [resources.md](resources.md#events).

<a id="event-create"></a>

**`event/create`**

```ts
utility.hook["event/create"](eventData: EventInsert): Promise<Event>
```

Records an event of an extension on an item: `resource`, `resource_uuid`, `event` (its type), `source` (the code of the extension) and `data`. Hands it to the handlers of extensions and the subscribed webhooks in the background and returns it. See [extensions.md](extensions.md#events-for-extensions).

- **Types:** [EventInsert](types.md#eventinsert), [Event](types.md#event)
- **Throws:** `an event requires the resource and the uuid it happened to`
- **Throws:** `an event type requires between 1 and 50 characters`, `the event type … must not contain a "."` - split its parts by `/`
- **Throws:** `an event source requires between 1 and 50 characters`
- **Throws:** `the data of an event has to be an object`
- **Note:** Without `source` the event belongs to `core`, and `event/update` and `event/delete` can not change it.

Example:

```ts
// an event of the extension shipping on an order - its handlers (`utility.event.on("order.parcel.ship", …)`)
// and the webhooks subscribed to it get it in the background. the parts of the type are split by `/`, never `.`
const event = await utility.hook["event/create"]({
    resource: "order",
    resource_uuid: orderUuid,
    event: "parcel/ship",
    source: "shipping",
    data: { carrier: "DHL", tracking: "00340434161094042557" },
    created_by: memberUuid
});
// → { uuid: "3b9e…", resource: "order", resource_uuid: "a1f0…", event: "parcel/ship", source: "shipping",
//     data: { carrier: "DHL", tracking: "0034…" }, created_at: …, created_by: "5d2c…", _resource: "event", … }
```

<a id="event-delete"></a>

**`event/delete`**

```ts
utility.hook["event/delete"](uuid: ResourceUUID, source: EventSource): Promise<void>
```

Deletes an event an extension recorded. Only the extension named as `source` may delete its own events.

- **Types:** [ResourceUUID](types.md#resourceuuid), [EventSource](types.md#eventsource)
- **Throws:** `event with uuid … not found`
- **Throws:** `event with uuid … does not belong to …` - `source` is `core` or another extension

Example:

```ts
// an event the extension shipping recorded by mistake - the events of hubsome (source `core`) or of another
// extension throw `event with uuid … does not belong to shipping`
await utility.hook["event/delete"](eventUuid, "shipping");
// → nothing
```

<a id="event-delete-by-resource"></a>

**`event/delete-by-resource`**

```ts
utility.hook["event/delete-by-resource"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    source: EventSource | null
): Promise<void>
```

Deletes the events of an item: only those of `source`, or with `null` all of them, the ones of hubsome included. hubsome keeps the history of a deleted item; this is what removes it.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [EventSource](types.md#eventsource)

Example:

```ts
// hubsome keeps the history of a deleted item - an extension that deletes an item of its custom resource
// ticket removes the history along with it. a source instead of null removes only the events of that extension
await utility.hook["shared/delete"](ticketUuid, "ticket");
await utility.hook["event/delete-by-resource"]("ticket", ticketUuid, null);
// → nothing
```

<a id="event-get-by-resource"></a>

**`event/get-by-resource`**

```ts
utility.hook["event/get-by-resource"](
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    filter?: EventFilter
): Promise<Event[]>
```

Returns the history of an item, the newest event first. `filter` narrows it: `source`, `event` (a type or a list of types) and `limit`.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid), [EventFilter](types.md#eventfilter), [Event](types.md#event)

Example:

```ts
// the last five parcels the extension shipping recorded on an order, the newest first - without a filter the
// whole history of the order, the events of hubsome included
const event = await utility.hook["event/get-by-resource"]("order", orderUuid, {
    source: "shipping",
    event: ["parcel/ship", "parcel/return"],
    limit: 5
});
// → [{ uuid: "3b9e…", event: "parcel/ship", source: "shipping", data: { carrier: "DHL", … }, created_at: …, … }]
```

<a id="event-update"></a>

**`event/update`**

```ts
utility.hook["event/update"](
    uuid: ResourceUUID,
    eventData: EventUpdate,
    source: EventSource
): Promise<Event>
```

Changes the type (`event`) or the `data` of an event an extension recorded and returns it. Only the extension named as `source` may change its own events; a property left out keeps its value.

- **Partial:** Changes only what is given - a property left out keeps its value. Unlike the update hooks, which write the whole item, the item need not be read first.
- **Types:** [ResourceUUID](types.md#resourceuuid), [EventUpdate](types.md#eventupdate), [EventSource](types.md#eventsource), [Event](types.md#event)
- **Throws:** `event with uuid … not found`
- **Throws:** `event with uuid … does not belong to …` - `source` is `core` or another extension
- **Throws:** The checks of `event/create` on the type and the data
- **Note:** Sends nothing to webhooks or handlers again.

Example:

```ts
// the tracking number was wrong - only the extension named as `source` may change its own events, a property
// left out keeps its value and `data` is replaced as a whole. nothing is sent to webhooks or handlers again
const event = await utility.hook["event/update"](
    eventUuid,
    { data: { carrier: "DHL", tracking: "00340434161094042564" } },
    "shipping"
);
// → { uuid: "3b9e…", event: "parcel/ship", source: "shipping", data: { carrier: "DHL", tracking: "…2564" }, … }
```

### Schedule jobs

The schedule jobs, run at set times: those of hubsome (Settings → System information → Schedule jobs) and those the extensions declare with `utility.scheduleJob.register`. See [operations.md](operations.md) and [extensions.md](extensions.md#schedule-jobs).

The fields, the API and the events of schedule jobs are in [resources.md](resources.md#schedule-jobs).

<a id="schedule-job-list"></a>

**`schedule_job/list`**

```ts
utility.hook["schedule_job/list"](): Promise<ScheduleJobStatus[]>
```

Lists the schedule jobs, run at set times: those of hubsome (`source` `core`) and those of the extensions (`utility.scheduleJob.register`), with the cron expression, the next run and how the last one ended.

- **Types:** [ScheduleJobStatus](types.md#schedulejobstatus)
- **Returns:** A list of `ScheduleJobStatus`, those of hubsome first.
- **Note:** The last run is the one on this instance since its start - the backup gives the last one of its plan, and its times are those of the plan (`cron` null, `link`).
- **Note:** The housekeeping of hubsome (tokens, sessions, attempts) is not listed.

<a id="schedule-job-run"></a>

**`schedule_job/run`**

```ts
utility.hook["schedule_job/run"](
    extensionCode: string | null,
    code: string
): Promise<ScheduleJobRun>
```

Runs a schedule job now, besides its times - `extensionCode` null for one of hubsome.

- **Types:** [ScheduleJobRun](types.md#schedulejobrun)
- **Returns:** `{ at, duration, status, error }` once it is done.
- **Throws:** `not_found` (404) - no such schedule job
- **Throws:** `schedule_job_not_manual` (403) - a schedule job of hubsome that is not run by hand (`manual` false), e.g. the backup
- **Throws:** `schedule_job_running` (409) - it runs already, here or on another instance
- **Throws:** `schedule_job_failed` (500) - with the message of the schedule job

### Background jobs

What takes longer than a click runs as a background job: its tasks are kept in the database, so it goes on after a restart. Extensions declare theirs with `utility.backgroundJob.register`. See [operations.md](operations.md#background-jobs) and [extensions.md](extensions.md#background-jobs).

The fields, the API and the events of background jobs are in [resources.md](resources.md#background-jobs).

<a id="background-job-cancel"></a>

**`background_job/cancel`**

```ts
utility.hook["background_job/cancel"](uuid: ResourceUUID): Promise<BackgroundJob>
```

Ends a background job that waits, runs or is paused. What its tasks did stays.

- **Types:** [ResourceUUID](types.md#resourceuuid), [BackgroundJob](types.md#backgroundjob)
- **Returns:** The background job: `uuid`, `status` (`queued`, `running`, `paused`, `done`, `failed`, `cancelled`), the tasks `total`, `done` and `failed`, and `error`.
- **Throws:** `not_found` (404) - no such background job
- **Throws:** `background_job_status` (409) - it ended already

<a id="background-job-get"></a>

**`background_job/get`**

```ts
utility.hook["background_job/get"](uuid: ResourceUUID): Promise<BackgroundJobDetail | null>
```

A background job, with the errors of its first failed tasks (`task_error`) and what its tasks gave (`result`).

- **Types:** [ResourceUUID](types.md#resourceuuid), [BackgroundJobDetail](types.md#backgroundjobdetail)
- **Returns:** The background job: `uuid`, `status` (`queued`, `running`, `paused`, `done`, `failed`, `cancelled`), the tasks `total`, `done` and `failed`, and `error` - null when there is none, e.g. as it ended more than 7 days ago.

<a id="background-job-list"></a>

**`background_job/list`**

```ts
utility.hook["background_job/list"](filter?: BackgroundJobFilter): Promise<BackgroundJob[]>
```

Lists the background jobs, the newest first - by `extension`, `code`, `status` or `created_by`, 50 by default.

- **Types:** [BackgroundJobFilter](types.md#backgroundjobfilter), [BackgroundJob](types.md#backgroundjob)
- **Returns:** The background jobs, see `background_job/get` - without what their tasks gave.

<a id="background-job-resume"></a>

**`background_job/resume`**

```ts
utility.hook["background_job/resume"](uuid: ResourceUUID): Promise<BackgroundJob>
```

Has a paused background job go on where it stopped.

- **Types:** [ResourceUUID](types.md#resourceuuid), [BackgroundJob](types.md#backgroundjob)
- **Returns:** The background job: `uuid`, `status` (`queued`, `running`, `paused`, `done`, `failed`, `cancelled`), the tasks `total`, `done` and `failed`, and `error`.
- **Throws:** `not_found` (404) - no such background job
- **Throws:** `background_job_status` (409) - it is not paused

<a id="background-job-retry"></a>

**`background_job/retry`**

```ts
utility.hook["background_job/retry"](uuid: ResourceUUID): Promise<BackgroundJob>
```

Runs the failed tasks of a background job that ended again.

- **Types:** [ResourceUUID](types.md#resourceuuid), [BackgroundJob](types.md#backgroundjob)
- **Returns:** The background job: `uuid`, `status` (`queued`, `running`, `paused`, `done`, `failed`, `cancelled`), the tasks `total`, `done` and `failed`, and `error`.
- **Throws:** `not_found` (404) - no such background job
- **Throws:** `background_job_status` (409) - it did not end, or no task failed

<a id="background-job-start"></a>

**`background_job/start`**

```ts
utility.hook["background_job/start"](
    extensionCode: string | null,
    code: string,
    input?: unknown,
    options?: { created_by?: ResourceUUID | null }
): Promise<BackgroundJob>
```

Starts a background job and gives it right away - `extensionCode` null for one of hubsome. `input` is a value that can be stored as JSON. It belongs to `created_by`, by default to the user of the listener or the request, who sees its progress in the header of the backend.

- **Types:** [ResourceUUID](types.md#resourceuuid), [BackgroundJob](types.md#backgroundjob)
- **Returns:** The background job: `uuid`, `status` (`queued`, `running`, `paused`, `done`, `failed`, `cancelled`), the tasks `total`, `done` and `failed`, and `error`.
- **Throws:** `not_found` (404) - the extension declares no such background job
- **Throws:** `background_job_running` (409) - the same background job with the same input did not end yet
- **Throws:** `background_job_empty` (409) - there is nothing to do

### Reading resources

Reading the items of a resource as hubsome holds them in memory - fast, and without asking the database. In a listener under the member access rules they return only what the member may read.

<a id="cache-get-resource"></a>

**`cache/get-resource`**

```ts
utility.hook["cache/get-resource"]<T>(
    resource: ResourceIdentifier,
    locale?: string,
    clone?: boolean
): T[] | null
```

Returns the items of `resource` from the cache, in the language `locale` if given. In a listener under member access only the items its member may read, see [member-access.md](member-access.md#listeners-under-enforce).

- **Types:** [ResourceIdentifier](types.md#resourceidentifier)
- **Returns:** The list, or `null` if the resource has nothing cached.
- **Throws:** `unsupported locale … provided` - `locale` is no language of the website
- **Note:** Without `clone: true` the items are those of the cache itself: change a copy, never them.
- **Note:** For a copy in the default language pass `undefined` as `locale`; `true` in its place is taken as a language and refused.

Example:

```ts
// the pages in the language of the session - a copy, so that they may be changed
const page = utility.hook["cache/get-resource"]<Page>("page", utility.locale.getCurrent(), true) ?? [];
const published = page.filter(item => item.published && !item.search_exclude);
// → [{ uuid: "5c1f…", slug: "about", title: "About us", url: "/de/about", published: true, tag: [ … ], … }]
```

<a id="cache-get-resource-by-key"></a>

**`cache/get-resource-by-key`**

```ts
utility.hook["cache/get-resource-by-key"]<T>(
    resource: ResourceIdentifier,
    key: string,
    value: any,
    clone?: boolean
): T
```

Returns the item of `resource` whose property `key` equals `value`, from the cache. `clone: true` returns a copy; without it the item is that of the cache itself.

- **Types:** [ResourceIdentifier](types.md#resourceidentifier)
- **Returns:** The item. It throws when no item has this value - wrap the call in `try` where that may happen.
- **Throws:** `item not found in cache` - no item has this value
- **Throws:** `cache is null` - the resource has nothing cached
- **Throws:** `not_found` (404) - in a listener under member access, its member may not read the item

Example:

```ts
let page: Page | null;
try {
    page = utility.hook["cache/get-resource-by-key"]<Page>("page", "slug", "support");
    // → { uuid: "9a0e…", slug: "support", title: "Support", url: "/support", html: "<section>…", … }
} catch {
    // no page has this slug - or, under member access, its member may not read it
    page = null;
}
```

### Barcodes and QR codes

<a id="render-barcode"></a>

**`render/barcode`**

```ts
utility.hook["render/barcode"](
    type: string,
    value: string | number,
    options?: {
        format?: "pdf" | "svg" | "png" | "jpg" | "jpeg";
        output?: "buffer" | "base64";
        width?: number;
        height?: number;
        color?: string;
        background?: string;
        display_value?: boolean;
        level?: "L" | "M" | "Q" | "H";
        margin?: number;
    }
): Buffer | string
```

Draws the barcode of `value` in the format `type` (e.g. `CODE128`, `EAN13`, or `QR` for a QR code) as a file of `options.format`: `pdf` (default), `svg`, `png` or `jpg`.

- **Returns:** A Buffer, or with `output: "base64"` a data URL.
- **Throws:** `missing barcode type`, `missing value` - an empty `type` or `value` (`0` counts as empty)
- **Throws:** `unsupported output format …`
- **Note:** Barcodes: `width` is the width of a bar (2), `height` 100, a transparent background, the value printed below unless `display_value: false`. `QR`: `width` is the size of a module in pixels (4), `margin` the quiet zone in modules (4), `level` the error correction (`M`), a white background.

Example:

```ts
// the barcode of an order as a png to embed in an email - with `output: "base64"` a data url, without it a Buffer
const barcode = utility.hook["render/barcode"]("CODE128", "A-1042", {
    format: "png",
    output: "base64",
    height: 60
});
// → "data:image/png;base64,iVBORw0KGgo…"

// a QR code as svg: `width` is the size of a module in pixels, `margin` the quiet zone in modules, `level` the
// error correction
const qrCode = utility.hook["render/barcode"]("QR", "https://example.com/ticket/7f3a", {
    format: "svg",
    output: "buffer",
    width: 6,
    level: "Q"
});
// → <Buffer 3c 3f 78 6d 6c …>
```

<a id="render-qr-code"></a>

**`render/qr-code`**

```ts
utility.hook["render/qr-code"](): Promise<void>
```

Does nothing. Use `render/barcode` with the type `QR`.

Example:

```ts
// this hook does nothing
await utility.hook["render/qr-code"]();
// → nothing

// a QR code is drawn by render/barcode with the type QR
const qrCode = utility.hook["render/barcode"]("QR", "https://example.com", { format: "png", output: "base64" });
// → "data:image/png;base64,iVBORw0KGgo…"
```

### Screenshots

Pictures of web pages, taken by the chromium hubsome brings along for its PDFs - of an address someone else gave as well: every connection of the browser goes through a proxy that reaches public addresses only.

<a id="browser-screenshot"></a>

**`browser/screenshot`**

```ts
utility.hook["browser/screenshot"](url: string, options?: BrowserScreenshotOptions): Promise<Buffer>
```

Takes a screenshot of the page at `url` as a visitor sees it: a fresh chromium without cookies, of the viewport only, once the page has loaded and its network has come to rest (8 seconds at most).

- **Types:** [BrowserScreenshotOptions](types.md#browserscreenshotoptions)
- **Returns:** The image as a Buffer - `png`, or `jpeg` or `webp` with `options.format`.
- **Throws:** `invalid url <url>`, `only http and https urls are allowed, not <protocol>`, `a url with a user or a password is not allowed`
- **Throws:** `the address of <host> is not public` - the host is or resolves to loopback, a private or link-local range (the metadata service of a cloud), carrier-grade nat or a reserved range; `the address of <host> could not be resolved`
- **Throws:** `the page <origin> did not load within <seconds> seconds`, `the page <origin> could not be loaded`, `the page <origin> answered with HTTP <status>` - a status of 400 or above
- **Throws:** `too many screenshots are waiting - try again later` - ten are waiting already
- **Note:** Every connection of the browser - the page, what it loads, its redirects, websockets - goes through a proxy of the hook that resolves every hostname itself and connects to public addresses only, so the page can not reach the instance or its network. QUIC and WebRTC are switched off, downloads, popups and dialogs refused, and a page loads 30 MB at most.
- **Note:** One browser runs at a time; the others wait for their turn. A screenshot takes a few seconds - call it in the background, not while a visitor waits for an answer.
- **Note:** `width` and `height` are the viewport in css pixels (1440 × 900), `scale` the device pixel ratio (1), `quality` that of `jpeg` and `webp` (80), `color_scheme` emulates `prefers-color-scheme`, `timeout` limits the whole screenshot (20 seconds, 60 at most) and `wait` waits after the page came to rest (500 ms).

### Utilities

<a id="utility-filter-internal-property"></a>

**`utility/filter-internal-property`**

```ts
utility.hook["utility/filter-internal-property"]<T>(
    resourceData: T,
    apiData?: API | null,
    options?: { resource?: ResourceIdentifier | null; internal?: boolean }
): T
```

Returns a copy of `resourceData`, an item or a list, without the internal properties (ids, who wrote the item, how its page is rendered) and filtered by the field settings of the API key `apiData`: those of `options.resource` if set there, else its global ones. Nested items are filtered as well; the data passed is not changed.

- **Types:** [API](types.md#api), [ResourceIdentifier](types.md#resourceidentifier)
- **Note:** Exclude mode removes the listed keys on every level, include mode keeps only the listed keys of the top items. Without `apiData` only the internal properties go; `options.internal: false` keeps them. See [api.md](api.md#setting-up-a-key).

Example:

```ts
// a custom endpoint of an extension answers with pages: without the internal properties (ids, who wrote them,
// how their page is rendered) and filtered by the field settings of the API key for page. the pages of the
// cache are not changed
const page = utility.hook["cache/get-resource"]<Page>("page") ?? [];
const result = utility.hook["utility/filter-internal-property"](page, apiKey, { resource: "page" });
// → [{ uuid: "5c1f…", slug: "about", title: "About us", url: "/about", published: true, … }] - without id,
//     created_by, updated_by, sitemap_exclude, …
```

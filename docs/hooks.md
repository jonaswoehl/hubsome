# Hooks

<!-- generated from the code of hubsome by scripts/docs/hooks.mjs - change hooks.json next to it or the code, not this file -->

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

[Pages](#pages) · [Posts](#posts) · [Collections](#collections) · [Tags](#tags) · [Navigations](#navigations) · [Sections of a navigation](#sections-of-a-navigation) · [Variables](#variables) · [Files](#files) · [Templates](#templates) · [Fields](#fields) · [Custom resources](#custom-resources) · [Items of a custom resource](#items-of-a-custom-resource) · [Translations](#translations) · [Share links](#share-links) · [Search](#search)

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

<a id="page-delete"></a>

**`page/delete`** - records `page.delete` (`<code>.delete` for a resource on the page template)

```ts
utility.hook["page/delete"](uuid: ResourceUUID, resourceCode?: ResourceIdentifier): Promise<void>
```

Deletes a page by its uuid along with its media and its links to collections, tags, policies and navigations.

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier)
- **Throws:** `page with uuid <uuid> not found`
- **Throws:** `trying to delete default page` - one of `index`, `signin`, `share` and `status`
- **Note:** `resourceCode` changes only the resource the event is recorded for; the page is always looked up among the pages.

<a id="page-initialize"></a>

**`page/initialize`**

```ts
utility.hook["page/initialize"](
    pageData: PageInsert & {
        collection?: ResourceUUID[] | null;
        tag?: ResourceUUID[] | null;
        policy?: ResourceUUID[] | null;
    },
    options?: { file?: { html?: string; css?: string; js?: string; watch?: boolean } }
): Promise<Page | void>
```

Creates the page, or updates the one with this `uuid` or else this `slug` - for the pages an extension or a theme brings. An existing page keeps what is not given; collections, tags and policies (as uuids) are taken when given and kept when left out.

- **Types:** [PageInsert](types.md#pageinsert), [ResourceUUID](types.md#resourceuuid), [Page](types.md#page)
- **Returns:** The page - or nothing when it exists and none of the values given differs from it.
- **Throws:** `page is missing uuid or slug as identifier`
- **Note:** `options.file` reads the content from an html, a css and a js file, which replace the content of the page. With `watch`, every change of a file is written to the page again as long as hubsome runs.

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

**`page/update`** - records `page.update`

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

<a id="post-delete"></a>

**`post/delete`** - records `post.delete`

```ts
utility.hook["post/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a post by its uuid along with its media and its links to collections, tags, policies, authors and navigations.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `post with uuid <uuid> not found`

<a id="post-update"></a>

**`post/update`** - records `post.update`

```ts
utility.hook["post/update"](postData: PostUpdate): Promise<Post>
```

Saves a post found by its `uuid` as given, with its collections, tags, policies, authors and the values of its custom fields, and returns it.

- **Types:** [PostUpdate](types.md#postupdate), [Post](types.md#post)
- **Throws:** `can not find post with uuid <uuid>`
- **Throws:** the errors of the slug, see `page/create`
- **Throws:** `field "<name>" (<code>) is required and must have a value`
- **Note:** Pass the whole post: texts and `published_at` left out are emptied, flags left out are off (an unpublished post), and `collection`, `tag`, `policy` and `author` left out remove all of them. Custom fields left out stay as they are. For a partial change use `shared/patch`.

### Collections

The fields, the API and the events of collections are in [resources.md](resources.md#collections).

<a id="collection-create"></a>

**`collection/create`** - records `collection.create`

```ts
utility.hook["collection/create"](collectionData: CollectionInsert): Promise<Collection>
```

Creates an item of [Collections](resources.md#collections) from the fields given and returns it.

- **Types:** [CollectionInsert](types.md#collectioninsert), [Collection](types.md#collection)

<a id="collection-delete"></a>

**`collection/delete`** - records `collection.delete`

```ts
utility.hook["collection/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a collection by its uuid and takes it out of the addresses of its pages and posts.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `collection with uuid <uuid> not found`

<a id="collection-update"></a>

**`collection/update`** - records `collection.update`

```ts
utility.hook["collection/update"](collectionData: CollectionUpdate): Promise<Collection>
```

Saves a collection found by its `uuid` as given, with its policies, and returns it. Its pages and posts get their new addresses.

- **Types:** [CollectionUpdate](types.md#collectionupdate), [Collection](types.md#collection)
- **Note:** Pass the whole collection: `published` left out becomes true, and `policy` left out removes every policy of the collection. For a partial change use `shared/patch`.

### Tags

The fields, the API and the events of tags are in [resources.md](resources.md#tags).

<a id="tag-create"></a>

**`tag/create`** - records `tag.create`

```ts
utility.hook["tag/create"](tagData: TagInsert): Promise<Tag>
```

Creates an item of [Tags](resources.md#tags) from the fields given and returns it.

- **Types:** [TagInsert](types.md#taginsert), [Tag](types.md#tag)

<a id="tag-delete"></a>

**`tag/delete`** - records `tag.delete`

```ts
utility.hook["tag/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes an item of [Tags](resources.md#tags) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

<a id="tag-update"></a>

**`tag/update`** - records `tag.update`

```ts
utility.hook["tag/update"](tagData: TagUpdate): Promise<Tag>
```

Saves a tag found by its `uuid` as given and returns it.

- **Types:** [TagUpdate](types.md#tagupdate), [Tag](types.md#tag)
- **Note:** Pass the whole tag: `slug` and `description` left out are emptied, `internal` and `published` left out are off. For a partial change use `shared/patch`.

### Navigations

The fields, the API and the events of navigations are in [resources.md](resources.md#navigations).

<a id="navigation-create"></a>

**`navigation/create`** - records `navigation.create`

```ts
utility.hook["navigation/create"](navigationData: NavigationInsert): Promise<Navigation>
```

Creates an item of [Navigations](resources.md#navigations) from the fields given and returns it.

- **Types:** [NavigationInsert](types.md#navigationinsert), [Navigation](types.md#navigation)

<a id="navigation-delete"></a>

**`navigation/delete`** - records `navigation.delete`

```ts
utility.hook["navigation/delete"](navigationUuid: ResourceUUID): Promise<void>
```

Deletes a navigation by its uuid along with its sections.

- **Types:** [ResourceUUID](types.md#resourceuuid)

<a id="navigation-update"></a>

**`navigation/update`** - records `navigation.update`

```ts
utility.hook["navigation/update"](navigationData: NavigationUpdate): Promise<Navigation>
```

Saves a navigation found by its `uuid` with its sections and returns it. Each entry of `section` with a `uuid` updates that section, one without creates it, and every section that is not listed is deleted.

- **Types:** [NavigationUpdate](types.md#navigationupdate), [Navigation](types.md#navigation)
- **Throws:** `no updating resource defined` - `updated_by` is missing
- **Note:** Leaving out `section` deletes every section of the navigation. A `title` left out is emptied.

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

<a id="section-delete"></a>

**`section/delete`** - records `section.delete`

```ts
utility.hook["section/delete"](sectionUuid: ResourceUUID): Promise<void>
```

Deletes a section by its uuid and its links to its navigation and its pages and posts.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Note:** The navigation the theme sees is not refreshed: the change shows after the next `navigation/update`.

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
- **Note:** `options.cache_rebuild: false`, for many variables in a row, also skips the event and the translation of the value: the variable reaches themes and listeners only when the variables are loaded again, at the latest after a restart.

<a id="global-delete"></a>

**`global/delete`** - records `global.delete`

```ts
utility.hook["global/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes an item of [Variables](resources.md#variables) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

<a id="global-update"></a>

**`global/update`** - records `global.update`

```ts
utility.hook["global/update"](globalData: GlobalUpdate): Promise<Global>
```

Saves a variable found by its `uuid` as given and returns it.

- **Types:** [GlobalUpdate](types.md#globalupdate), [Global](types.md#global)
- **Note:** Pass the whole variable: `value`, `name` and `description` left out are emptied, `localize` and `encrypt` left out are off. With `encrypt` on, pass the plain `value` every time - it is encrypted again.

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
- **Throws:** `no file name provided` - a `custom` media without `name` and without `resize`
- **Throws:** `invalid file name <name>`, `invalid file extension <extension>`
- **Note:** The item is `mediaData.uuid`, not `resource_uuid`.
- **Note:** A media with the same name replaces the stored one; its files keep their uuids.
- **Note:** Records `<resource>.media.create`; `options.event: false` skips it. `options.source: "field"` stores the image of a `media` field, whose code is the `type`, without an event.
- **Note:** `options.skip_type_check` allows other types; `options.rebuild_cache: false` stores without refreshing what the website and the sessions see.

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

<a id="file-shared-get-recurring"></a>

**`file/shared/get-recurring`**

```ts
utility.hook["file/shared/get-recurring"](fileUuid: ResourceUUID): Promise<any[]>
```

Not yet: returns an empty list for every file.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Returns:** An empty list.

<a id="file-shared-move"></a>

**`file/shared/move`**

```ts
utility.hook["file/shared/move"](fileData: File, target: File | string): Promise<File>
```

Moves a file into the folder `target` - a folder or its path, e.g. `/documents/2024` - on disk and in hubsome, and returns the moved file. A path that does not exist is created on disk, but not as a folder of the file browser.

- **Types:** [File](types.md#file)
- **Throws:** `can not find file with uuid <uuid>`
- **Note:** Moves files only, not folders.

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

<a id="file-table-read"></a>

**`file/table/read`**

```ts
utility.hook["file/table/read"](fileBuffer: Buffer, fileType: "xlsx"): Promise<ExcelJS.Workbook>
```

Reads an xlsx file from `fileBuffer` and returns it as a workbook of the library ExcelJS, to read its sheets and cells.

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

### Templates

The fields, the API and the events of templates are in [resources.md](resources.md#templates).

<a id="template-create"></a>

**`template/create`** - records `template.create`

```ts
utility.hook["template/create"](templateData: TemplateInsert): Promise<Template>
```

Creates a template and returns it. A `partial` is registered with the website under its `code` right away.

- **Types:** [TemplateInsert](types.md#templateinsert), [Template](types.md#template)
- **Throws:** `no identifier provided`
- **Throws:** `invalid character <character> found in identifier` - `code` holds `-`, `@` or a space

<a id="template-delete"></a>

**`template/delete`** - records `template.delete`

```ts
utility.hook["template/delete"](templateUuid: ResourceUUID): Promise<void>
```

Deletes a template by its uuid. A `partial` is no longer available to the website.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `can not find template with uuid <uuid>`
- **Throws:** `not allowed to delete default template` - a template hubsome ships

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
- **Throws:** `invalid template kind <kind>` - not `email`, `page` or `post`
- **Throws:** `template <code> is missing name`
- **Throws:** the errors of `code`, see `template/create`
- **Note:** `options.file` reads the content from an html, a css and a js file, which replace the content of the template. With `watch`, every change of a file is written to the template again as long as hubsome runs.

<a id="template-update"></a>

**`template/update`** - records `template.update`

```ts
utility.hook["template/update"](templateData: TemplateUpdate): Promise<Template>
```

Saves a template found by its `uuid` as given and returns it. A `partial` is registered with the website again.

- **Types:** [TemplateUpdate](types.md#templateupdate), [Template](types.md#template)
- **Throws:** `template with uuid <uuid> not found in database`
- **Throws:** the errors of `code`, see `template/create`
- **Note:** Pass the whole template: `content` and `inline_css` left out are emptied, and `parent` left out removes it.

<a id="template-validate"></a>

**`template/validate`**

```ts
utility.hook["template/validate"](templateData: Template): Promise<void>
```

Checks a template before it is saved. Only the template `signin` is checked: its `html` must render the signin token, else the mail would carry no link. Every other template passes.

- **Types:** [Template](types.md#template)
- **Throws:** `template has no content`
- **Throws:** `signin token not part of rendered template`

### Fields

The fields, the API and the events of fields are in [resources.md](resources.md#fields).

<a id="field-create"></a>

**`field/create`** - records `field.create`

```ts
utility.hook["field/create"](
    fieldData: FieldInsert,
    options?: { skip_cache?: boolean }
): Promise<Field>
```

Adds a field to the resource `fieldData.resource`: stores the field and adds its column to every item of the resource. Returns the field.

- **Types:** [FieldInsert](types.md#fieldinsert), [Field](types.md#field)
- **Throws:** `no identifier provided` - `code` is empty
- **Throws:** `identifier is reserved` - `code` is a property every item has, such as `uuid`, `code`, `config` or `data`
- **Throws:** `only internal fields may start with _`
- **Throws:** `field may not include whitespaces`
- **Note:** `options.skip_cache: true` leaves the items of the resource and the sessions as they are, for creating several fields in a row; the last call without it brings them up to date.

<a id="field-delete"></a>

**`field/delete`** - records `field.delete`

```ts
utility.hook["field/delete"](fieldUuid: ResourceUUID): Promise<void>
```

Deletes a field by its uuid along with its column and every value in it, and the translations of its values. For a `media` or `multi_media` field the images of every item are deleted as well.

- **Types:** [ResourceUUID](types.md#resourceuuid)

<a id="field-initialize"></a>

**`field/initialize`**

```ts
utility.hook["field/initialize"](fieldData: Field): Promise<Field | void>
```

Creates the field unless its resource already has a field with this `code` - for the fields an extension brings. A field that exists is not changed.

- **Types:** [Field](types.md#field)
- **Returns:** The new field, or nothing when the field existed.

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
- **Throws:** `<resource> with uuid <uuid> not found` - no such item
- **Note:** Records `<resource>.media.create` only when `options.event` is given.
- **Note:** `options.rebuild_cache: false` saves the image without refreshing what the website and the sessions see, for uploads in a row.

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

<a id="field-update"></a>

**`field/update`** - records `field.update`

```ts
utility.hook["field/update"](fieldData: FieldUpdate): Promise<Field>
```

Saves a field found by its `uuid` as given and returns it. `uuid`, `resource`, `type`, `code` and `name` are required.

- **Types:** [FieldUpdate](types.md#fieldupdate), [Field](types.md#field)
- **Throws:** `can not find field with uuid <uuid>`
- **Throws:** `the type of the field <code> can not change from <type> to <type> - create a new field instead` - a change from or to `editor` or `json`
- **Throws:** the errors of `field/create` for `code`
- **Note:** Pass the whole field: the texts left out are emptied and `localize`, `unique` and `required` left out are off. A `position` left out stays as it is.

### Custom resources

The fields, the API and the events of custom resources are in [resources.md](resources.md#custom-resources).

<a id="resource-create"></a>

**`resource/create`** - records `resource.create`

```ts
utility.hook["resource/create"](resourceData: ResourceInsert): Promise<Resource>
```

Creates a custom resource: its table with the properties of its `template` (`shared`, `member` or `page`) and the fields of `field`. Returns the resource.

- **Types:** [ResourceInsert](types.md#resourceinsert), [Resource](types.md#resource)
- **Throws:** `invalid resource code <code> - ...` - not lowercase letters, digits, `_` and `-` starting with a letter, up to 50
- **Throws:** `invalid resource template <template>; ...`
- **Throws:** `a resource can not be name <code> as /api/<code> is a reserved api path`
- **Throws:** `invalid navigation group <group>; ...` - `backend_component_type` other than `content`, `profile` or `sales`
- **Note:** Every existing API key gets the new resource switched on with create, read, update and delete; the global permissions of the key still apply, see [api.md](api.md#setting-up-a-key).

<a id="resource-delete"></a>

**`resource/delete`** - records `resource.delete`

```ts
utility.hook["resource/delete"](resourceUuid: ResourceUUID): Promise<void>
```

Deletes a custom resource by its uuid with its table - every item in it - its fields and the media of its items.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `resource with uuid <uuid> not found`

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

Saves a custom resource found by its `uuid` as given and returns it. A new `code` renames its table and moves its fields and media along - the address in the backend and the path of the API change with it.

- **Types:** [ResourceUpdate](types.md#resourceupdate), [Resource](types.md#resource)
- **Throws:** `resource with uuid <uuid> not found`
- **Note:** Pass the whole definition: `description`, `identifier` and `backend_component_type` left out are emptied, `backend_component_hidden` is off. A new `template` is stored, but the properties of the items stay as they are.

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

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier), [EventHookOptions](types.md#eventhookoptions), [SharedTemplate](types.md#sharedtemplate)
- **Returns:** The item.
- **Throws:** `not_found` - no item with this uuid
- **Throws:** `not_patchable` - the resource has no update hook
- **Throws:** the errors of the update hook of the resource and of the member access rules
- **Note:** It runs the update hook of the resource, so its checks and its event apply. `options.updated_by` names who changed it.

<a id="shared-update"></a>

**`shared/update`** - records `<code>.update`

```ts
utility.hook["shared/update"](
    sharedData: SharedTemplateUpdate,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<SharedTemplate>
```

Saves an item of `resourceCode` found by its `uuid` and returns it. The values of the fields given are written; fields left out stay as they are.

- **Types:** [SharedTemplateUpdate](types.md#sharedtemplateupdate), [ResourceIdentifier](types.md#resourceidentifier), [EventHookOptions](types.md#eventhookoptions), [SharedTemplate](types.md#sharedtemplate)
- **Throws:** the errors of the slug, see `page/create`
- **Throws:** `field "<name>" (<code>) is required and must have a value`
- **Throws:** `not_found` and the other refusals of the member access rules, see `shared/create`
- **Note:** `slug`, `page_uuid` and `sitemap_exclude` left out are emptied and `published` left out becomes true - use `shared/patch` to change single values.
- **Note:** Records `<code>.update` with what changed, nothing when nothing changed; `options.event: false` skips it. Member access as with `shared/create`.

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

<a id="locale-update"></a>

**`locale/update`**

```ts
utility.hook["locale/update"](localeData: LocaleUpdateData | LocaleUpdateData[]): Promise<void>
```

Sets the translation of one term (`uuid`) into the language `locale`; `value: null` removes it. Takes one change or a list of them.

- **Types:** [LocaleUpdateData](types.md#localeupdatedata)
- **Note:** The API does the same with `PATCH /api/locale/<uuid>`, see [resources.md](resources.md#translations).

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

<a id="share-delete"></a>

**`share/delete`** - records `<resource>.share.delete`

```ts
utility.hook["share/delete"](shareUuid: ResourceUUID, options?: EventHookOptions): Promise<void>
```

Deletes a share link by its uuid, with its token: the link stops working at once.

- **Types:** [ResourceUUID](types.md#resourceuuid), [EventHookOptions](types.md#eventhookoptions)
- **Throws:** `share with uuid <uuid> not found` - no share has this uuid
- **Note:** `options.event.created_by` names who revoked it.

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

<a id="share-update"></a>

**`share/update`** - records `<resource>.share.update`

```ts
utility.hook["share/update"](
    shareUuid: ResourceUUID,
    shareData: Pick<Share, "name" | "message" | "updated_by">,
    options?: EventHookOptions
): Promise<ShareLink>
```

Changes the `name` and the `message` of a share link and returns it. An empty `name` keeps the current one; a `message` left out stays, an empty one is removed.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Share](types.md#share), [EventHookOptions](types.md#eventhookoptions), [ShareLink](types.md#sharelink)
- **Throws:** `share with uuid <uuid> not found` - no share has this uuid
- **Note:** It records the event only when something changed.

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

<a id="search-frontend"></a>

**`search/frontend`**

```ts
utility.hook["search/frontend"](
    sessionId: SessionId,
    query: string,
    options?: SearchOptions
): Promise<Record<string, any>>
```

Searches what the session `sessionId` may see for `query`, a substring without regard to case, and skips pages and posts marked Exclude from search. By default it searches the lists of the signed-in member (the pages, posts and articles a policy opens for them); `options.core: true` searches the lists of the session, e.g. its pages and posts. See [content.md](content.md#search).

- **Types:** [SessionId](types.md#sessionid), [SearchOptions](types.md#searchoptions)
- **Returns:** An object with a list of the matching items per resource searched, by its code (`{ page: […], post: […] }`) - a resource without a match has an empty list. With `options.resource`, `options.limit_resource` cuts each list to that many items.
- **Throws:** `no query parameter defined`
- **Throws:** `invalid search query` - `query` holds characters a search does not take
- **Throws:** `no session data found for session …`, `can not determine issuer of frontend session`
- **Note:** Without `options.property` it searches articles, businesses, files, pages and posts only, each by its own properties (e.g. pages by title, content, slug and address).
- **Note:** A guest finds nothing without `options.core: true`.
- **Note:** The content of the cards Members only is not searched, and it is cut out of the `html` of the pages and posts it returns.

Example:

```ts
// a search box of a theme: what the visitor of the session may see, at most 5 pages and 5 posts
const result = await utility.hook["search/frontend"](utility.session.id, query, {
    core: true,
    resource: ["page", "post"],
    limit_resource: 5
});
// → { page: [{ uuid: "5c1f…", title: "About us", url: "/about", … }], post: [] }
```

## Commerce

[Articles](#articles) · [Carts](#carts) · [Orders](#orders) · [Payments](#payments) · [Payment methods](#payment-methods) · [Subscriptions](#subscriptions) · [Vouchers](#vouchers) · [Promotions](#promotions) · [Tax rates](#tax-rates) · [Units](#units) · [Countries](#countries)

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

<a id="article-stock-release"></a>

**`article/stock/release`** - records `article.stock`

```ts
utility.hook["article/stock/release"](
    change: StockChange[],
    options?: Pick<StockOptions, "order_uuid">
): Promise<void>

interface StockChange {
    uuid: ResourceUUID;
    amount: number;
}

interface StockOptions {
    allow_negative?: boolean;
    order_uuid?: ResourceUUID | null;
}
```

Gives back the stock `article/stock/reserve` took (`change`). An article deleted in between, or whose stock is no longer kept, is left out. `options.order_uuid` goes into the events.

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

<a id="cart-clear"></a>

**`cart/clear`**

```ts
utility.hook["cart/clear"](cartUuid: Cart["uuid"]): Promise<void>
```

Removes every line of the cart `cartUuid` and keeps the cart.

- **Types:** [Cart](types.md#cart)
- **Throws:** `cart with uuid <uuid> not found` - no such cart

<a id="cart-create"></a>

**`cart/create`**

```ts
utility.hook["cart/create"](cartData: CartInsert): Promise<Cart>
```

Creates an empty cart for the owner `resource`, `resource_uuid` and returns it. `identifier` (e.g. `shop`) is required, although the type lets it out.

- **Types:** [CartInsert](types.md#cartinsert), [Cart](types.md#cart)
- **Note:** It does not look for an existing cart: a second cart of the owner with the same identifier can be created, and `cart/get-by-owner` then finds only one of them.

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

<a id="cart-initialize"></a>

**`cart/initialize`**

```ts
utility.hook["cart/initialize"](
    resource: string,
    resourceUuid: ResourceUUID,
    identifier?: string
): Promise<Cart>
```

Returns the cart of the owner `resource`, `resourceUuid` with the `identifier`. It is meant to create the cart when there is none - not yet: it throws then, like `cart/get-by-owner`.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Cart](types.md#cart)
- **Throws:** `invalid cart resource` - `resource` is not `guest`, `member` or a custom resource on the member template
- **Throws:** `cart for resource <resource> with uuid <uuid> not found` - the owner has no such cart yet
- **Note:** Until then, create a missing cart with `cart/create`, see [commerce.md](commerce.md#carts).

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

<a id="order-create-from-cart"></a>

**`order/create-from-cart`** - records `order.oversold`

```ts
utility.hook["order/create-from-cart"](
    cartUuid: ResourceUUID,
    orderData: OrderInsert,
    options?: OrderStockOptions
): Promise<Order>
```

Creates an order of the lines of the cart `cartUuid`, then deletes the cart. The lines keep a snapshot of the articles as they are now; `orderData` gives the owner, the addresses, `status` (`pending` by default) and `source` (`core` by default).

- **Types:** [ResourceUUID](types.md#resourceuuid), [OrderInsert](types.md#orderinsert), [OrderStockOptions](types.md#orderstockoptions), [Order](types.md#order)
- **Returns:** The new order with its lines and totals. Its `reference_number` is a uuid unless one is given.
- **Throws:** `cart with uuid <uuid> not found` - no such cart
- **Throws:** `no articles in cart <uuid>` - the cart is empty
- **Throws:** `article … is sold out`, `article … is only available … times`, `article … not found` - 409 (`sold_out`, `insufficient_stock`, `not_found`): an article can not be bought in its amount - with `stock: reserve`, before anything is written
- **Note:** Every article of the cart needs a tax rate and a currency, or the order fails.
- **Note:** Unlike `order/create` it records no `order.create` event - react to `payment.create` instead.
- **Note:** `options.stock`: `reserve` (the default) reduces the stock and refuses an article that can not be bought; `oversell` (paid already) reduces it, never refuses, marks the order `stock_oversold` and records `order.oversold`; `reserved`: the caller reduced it, `options.stock_change` is what it took. An order that fails gives its stock back. See [commerce.md](commerce.md#stock).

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

<a id="order-update"></a>

**`order/update`** - records `order.update`

```ts
utility.hook["order/update"](
    orderData: Order,
    articleArray: (ResourceUUID | Article)[]
): Promise<Order>
```

Saves an order, found by its `uuid`, replaces its lines and returns it. Article objects in `articleArray` keep their `amount`, `comment` and `price_sales` in the snapshot of their line; the rest of the snapshot is taken from the article as it is now.

- **Types:** [Order](types.md#order), [ResourceUUID](types.md#resourceuuid), [Article](types.md#article)
- **Throws:** `article with uuid <uuid> not found` - an article does not exist
- **Note:** It writes the whole order: a field left out is reset - `status` to `pending`, the addresses to empty, `reference_number` to a new uuid.
- **Note:** Known limitation: lines given as uuids are saved without a snapshot, and the order then fails to load. Give article objects.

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

<a id="payment-delete"></a>

**`payment/delete`**

```ts
utility.hook["payment/delete"](): Promise<void>
```

Does nothing yet.

<a id="payment-update"></a>

**`payment/update`**

```ts
utility.hook["payment/update"](): Promise<void>
```

Does nothing yet.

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
- **Throws:** `invalid payment_method type <type>; valid types are ...` - an unknown `type`
- **Note:** Set the credentials afterwards with `payment_method/update`, see [commerce.md](commerce.md#payment-methods).

<a id="payment-method-delete"></a>

**`payment_method/delete`** - records `payment_method.delete`

```ts
utility.hook["payment_method/delete"](paymentMethodUuid: ResourceUUID): Promise<void>
```

Deletes a payment method by its uuid, together with the subscription plans of articles at it.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `can not find payment method with uuid <uuid>` - no such method
- **Throws:** `the payment method is used by <n> payment(s) and <n> subscription(s) - deactivate it instead` - payments or subscriptions refer to it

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
- **Note:** The answer of PayPal is not checked: if PayPal refuses, it resolves to `undefined`. The description of the purchase at PayPal is a fixed German text.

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
- **Note:** Each click adds one unit of the article to the cart `paypal` of the visitor, which has to exist - see [commerce.md](commerce.md#paying-with-paypal).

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

<a id="payment-method-update"></a>

**`payment_method/update`** - records `payment_method.update`

```ts
utility.hook["payment_method/update"](
    paymentMethodData: PaymentMethodUpdate
): Promise<PaymentMethod>
```

Saves a payment method, found by its `uuid`, and returns it. It writes the whole method: `type` and the full `config` are required, and a field left out is emptied (`active` turns `false`).

- **Types:** [PaymentMethodUpdate](types.md#paymentmethodupdate), [PaymentMethod](types.md#paymentmethod)
- **Throws:** `invalid payment_method type <type>; valid types are ...` - an unknown `type`
- **Throws:** `invalid value <value> for <key>; valid options are ...` - a PayPal `button` style that does not exist
- **Throws:** `the publishable key of stripe starts with pk_test_ or pk_live_` - and the like for `secret_key` and `webhook_secret`
- **Throws:** `the publishable and the secret key of stripe have to be both test or both live keys`
- **Throws:** `invalid currency <currency>; a three letter iso code like eur` - Stripe without a valid `currency`
- **Note:** The secrets (`client_secret`, `secret_key`, `webhook_secret`) are given in plain text and stored encrypted. Give them every time: a secret left out is removed.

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

<a id="subscription-delete"></a>

**`subscription/delete`** - records `subscription.delete`

```ts
utility.hook["subscription/delete"](subscriptionUuid: ResourceUUID): Promise<void>
```

Deletes the record of a subscription in hubsome.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Note:** The subscription at the provider stays - cancel it first with `subscription/cancel`. Its orders and payments stay as well.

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

<a id="subscription-get"></a>

**`subscription/get`**

```ts
utility.hook["subscription/get"](subscriptionUuid: ResourceUUID): Subscription | null
```

Returns the subscription `subscriptionUuid`, or `null` when there is none.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Subscription](types.md#subscription)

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

<a id="subscription-update"></a>

**`subscription/update`** - records `subscription.update`

```ts
utility.hook["subscription/update"](subscriptionData: SubscriptionUpdate): Promise<Subscription>
```

Saves the fields given of a subscription (`external_id`, `status`, `paid_until`, `config`), found by its `uuid`, and returns it. Fields left out keep their value.

- **Types:** [SubscriptionUpdate](types.md#subscriptionupdate), [Subscription](types.md#subscription)
- **Throws:** `subscription <uuid> not found`
- **Throws:** `invalid subscription status <status>; valid are ...`
- **Note:** It does not reach the provider - `subscription/cancel` ends a subscription there. The next notification of the provider takes its state over again.

### Vouchers

The fields, the API and the events of vouchers are in [resources.md](resources.md#vouchers).

<a id="voucher-calculate"></a>

**`voucher/calculate`**

```ts
utility.hook["voucher/calculate"](voucher: Pick<Voucher, "type" | "value">, amount: number): number
```

Returns what is left of `amount` once the voucher is applied: `percentage` takes `value` percent off, `fixed` takes `value` off, `free` leaves 0. Never below 0, rounded to cents.

- **Types:** [Voucher](types.md#voucher)
- **Throws:** `invalid voucher type <type>` - not `percentage`, `fixed` or `free`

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

<a id="voucher-delete"></a>

**`voucher/delete`** - records `voucher.delete`

```ts
utility.hook["voucher/delete"](voucherUuid: ResourceUUID): Promise<void>
```

Deletes a voucher by its uuid, with its links to articles and promotions.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Note:** Its redemptions stay - they record what an owner was granted.

<a id="voucher-get"></a>

**`voucher/get`**

```ts
utility.hook["voucher/get"](voucherUuid: ResourceUUID): Promise<Voucher | null>
```

Returns the voucher `voucherUuid` with its articles, its `usage_count` and its latest redemptions, or `null` when there is none.

- **Types:** [ResourceUUID](types.md#resourceuuid), [Voucher](types.md#voucher)

<a id="voucher-get-redemptions"></a>

**`voucher/get-redemptions`**

```ts
utility.hook["voucher/get-redemptions"](
    target: ResourceUUID | { resource: string; resource_uuid: ResourceUUID }
): Promise<VoucherRedemption[]>
```

Returns the redemptions of the voucher `target`, or, with an owner `{ resource, resource_uuid }`, every redemption of that owner - the newest first.

- **Types:** [ResourceUUID](types.md#resourceuuid), [VoucherRedemption](types.md#voucherredemption)

<a id="voucher-list"></a>

**`voucher/list`**

```ts
utility.hook["voucher/list"](): Promise<(Voucher & { usage_count: number })[]>
```

Returns every voucher with how often it was redeemed (`usage_count`), the newest first.

- **Types:** [Voucher](types.md#voucher)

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

<a id="voucher-update"></a>

**`voucher/update`** - records `voucher.update`

```ts
utility.hook["voucher/update"](voucherData: VoucherUpdate): Promise<Voucher>
```

Saves the fields given of a voucher, found by its `uuid`, and returns it. Fields left out keep their value; `article` replaces its articles (empty or `null`: every article).

- **Types:** [VoucherUpdate](types.md#voucherupdate), [Voucher](types.md#voucher)
- **Throws:** `voucher <uuid> not found`
- **Throws:** `voucher code <code> exists already` - another voucher has the code, regardless of case
- **Throws:** the checks of type, duration and usage limit of `voucher/create`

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

<a id="promotion-delete"></a>

**`promotion/delete`** - records `promotion.delete`

```ts
utility.hook["promotion/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a promotion by its uuid, together with its media files.

- **Types:** [ResourceUUID](types.md#resourceuuid)

<a id="promotion-update"></a>

**`promotion/update`** - records `promotion.update`

```ts
utility.hook["promotion/update"](promotionData: PromotionUpdate): Promise<Promotion>
```

Saves a promotion, found by its `uuid`, and returns it. It writes the whole promotion: a field left out is emptied (`published` turns `false`), and the lists `article`, `tag` and `voucher` replace the linked items - a list left out removes them.

- **Types:** [PromotionUpdate](types.md#promotionupdate), [Promotion](types.md#promotion)
- **Throws:** `missing title` - no `title` given
- **Note:** Values of custom fields are saved for the codes given only.

### Tax rates

The fields, the API and the events of tax rates are in [resources.md](resources.md#tax-rates).

<a id="tax-rate-create"></a>

**`tax_rate/create`** - records `tax_rate.create`

```ts
utility.hook["tax_rate/create"](taxRateData: TaxRateInsert): Promise<TaxRate>
```

Creates an item of [Tax rates](resources.md#tax-rates) from the fields given and returns it.

- **Types:** [TaxRateInsert](types.md#taxrateinsert), [TaxRate](types.md#taxrate)

<a id="tax-rate-delete"></a>

**`tax_rate/delete`** - records `tax_rate.delete`

```ts
utility.hook["tax_rate/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a tax rate by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Note:** Nothing checks whether articles use it: they are left without a tax rate, and a cart with such an article fails to load.

<a id="tax-rate-update"></a>

**`tax_rate/update`** - records `tax_rate.update`

```ts
utility.hook["tax_rate/update"](taxRateData: TaxRateUpdate): Promise<TaxRate>
```

Saves a tax rate, found by its `uuid`, and returns it. It writes the whole tax rate: give `name` and `rate`. The articles with this rate take the new rate over.

- **Types:** [TaxRateUpdate](types.md#taxrateupdate), [TaxRate](types.md#taxrate)

### Units

The fields, the API and the events of units are in [resources.md](resources.md#units).

<a id="unit-create"></a>

**`unit/create`** - records `unit.create`

```ts
utility.hook["unit/create"](unitData: UnitInsert): Promise<Unit>
```

Creates an item of [Units](resources.md#units) from the fields given and returns it.

- **Types:** [UnitInsert](types.md#unitinsert), [Unit](types.md#unit)

<a id="unit-delete"></a>

**`unit/delete`** - records `unit.delete`

```ts
utility.hook["unit/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a unit by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Note:** Nothing checks whether articles use it: they are left without a unit.

<a id="unit-update"></a>

**`unit/update`** - records `unit.update`

```ts
utility.hook["unit/update"](unitData: UnitUpdate): Promise<Unit>
```

Saves a unit, found by its `uuid`, and returns it. It writes the whole unit: give `type`, `name` and `symbol`.

- **Types:** [UnitUpdate](types.md#unitupdate), [Unit](types.md#unit)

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

Creates a country from the fields given and returns it. `continent` is one of the German names `Europa`, `Asien`, `Nordamerika`, `Südamerika`, `Australien`, `Afrika`, `Antarktika`.

- **Types:** [CountryInsert](types.md#countryinsert), [Country](types.md#country)
- **Returns:** The country - nothing with `cache_rebuild: false`.
- **Throws:** `invalid continent provided` - `continent` is not one of the names above
- **Note:** With `cache_rebuild: false` (for creating many in a row) the new country is not served until hubsome loads its countries again, at the latest at its next start.

<a id="country-delete"></a>

**`country/delete`** - records `country.delete`

```ts
utility.hook["country/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a country by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Note:** Nothing checks whether businesses or orders use it. If it is the country of the business of the brand, every cart fails to load until the business gets another country.

<a id="country-update"></a>

**`country/update`** - records `country.update`

```ts
utility.hook["country/update"](countryData: CountryUpdate): Promise<Country>
```

Saves a country, found by its `uuid`, and returns it. It writes the whole country: give every field - a `currency_uuid` left out is emptied.

- **Types:** [CountryUpdate](types.md#countryupdate), [Country](types.md#country)
- **Throws:** `invalid continent provided` - `continent` is not one of the names of `country/create`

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

<a id="member-delete"></a>

**`member/delete`** - records `member.delete` (`<code>.delete` for a resource on the member template)

```ts
utility.hook["member/delete"](uuid: ResourceUUID, resourceCode?: ResourceIdentifier): Promise<void>
```

Deletes a member by its uuid, or with `resourceCode` an item of a resource on the member template, together with its passkeys and its second factor. The media files of a member are deleted as well.

- **Types:** [ResourceUUID](types.md#resourceuuid), [ResourceIdentifier](types.md#resourceidentifier)
- **Throws:** `member with uuid <uuid> not found` - no item of the resource has this uuid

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
- **Note:** Not yet: `website`, tags and custom fields are not saved on create - set them with `business/update`.

<a id="business-delete"></a>

**`business/delete`** - records `business.delete`

```ts
utility.hook["business/delete"](uuid: Business["uuid"]): Promise<void>
```

Deletes a business by its uuid, with its links to other items (e.g. its tags) and its media files.

- **Types:** [Business](types.md#business)
- **Note:** Its members stay and still name it in `business_uuid`.

<a id="business-update"></a>

**`business/update`** - records `business.update`

```ts
utility.hook["business/update"](businessData: BusinessUpdate): Promise<Business>
```

Saves a business, found by its `uuid`, and returns it. Every property is written: one left out is emptied, `active` left out switches the business off, and `tag` left out removes its tags. Custom fields are saved only when `field` is given.

- **Types:** [BusinessUpdate](types.md#businessupdate), [Business](types.md#business)

### Memberships

The fields, the API and the events of memberships are in [resources.md](resources.md#memberships).

<a id="membership-create"></a>

**`membership/create`** - records `membership.create`

```ts
utility.hook["membership/create"](membershipData: MembershipInsert): Promise<Membership>
```

Creates an item of [Memberships](resources.md#memberships) from the fields given and returns it.

- **Types:** [MembershipInsert](types.md#membershipinsert), [Membership](types.md#membership)

<a id="membership-delete"></a>

**`membership/delete`** - records `membership.delete`

```ts
utility.hook["membership/delete"](membershipUuid: ResourceUUID): Promise<void>
```

Deletes a membership by its uuid and removes it from the policies that list it.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `can not find membership with uuid <uuid>` - no membership has this uuid

<a id="membership-update"></a>

**`membership/update`** - records `membership.update`

```ts
utility.hook["membership/update"](membershipData: MembershipUpdate): Promise<Membership>
```

Saves the name and the descriptions of a membership, found by its `uuid`, and returns it. A description left out is emptied.

- **Types:** [MembershipUpdate](types.md#membershipupdate), [Membership](types.md#membership)
- **Throws:** `can not find membership with uuid <uuid>` - no membership has this uuid

### Policies

The fields, the API and the events of policies are in [resources.md](resources.md#policies).

<a id="policy-create"></a>

**`policy/create`** - records `policy.create`

```ts
utility.hook["policy/create"](policyData: PolicyInsert): Promise<Policy>
```

Creates an item of [Policies](resources.md#policies) from the fields given and returns it.

- **Types:** [PolicyInsert](types.md#policyinsert), [Policy](types.md#policy)

<a id="policy-delete"></a>

**`policy/delete`** - records `policy.delete`

```ts
utility.hook["policy/delete"](policyUuid: ResourceUUID): Promise<void>
```

Deletes an item of [Policies](resources.md#policies) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

<a id="policy-update"></a>

**`policy/update`** - records `policy.update`

```ts
utility.hook["policy/update"](policyData: PolicyUpdate): Promise<Policy>
```

Saves a policy, found by its `uuid`, and returns it. With `item` its members, businesses and memberships are replaced: one row per resource with its `resource_uuid` list and `inverse` to exclude them instead of granting. Without `item` they stay.

- **Types:** [PolicyUpdate](types.md#policyupdate), [Policy](types.md#policy)
- **Note:** `active` left out switches the policy off. `code` and `name` are required.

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

Mails a signup link to `emailAddress` for a new member, or with `options.resource` an item of a resource on the member template. Names and gender are kept with the link for `session/signup/execute`; `redirect` (after the signup) and `path` (the page of the link, default `/signup`) only when they are paths of the instance.

- **Types:** [SessionId](types.md#sessionid), [ResourceIdentifier](types.md#resourceidentifier), [ResourceUUID](types.md#resourceuuid)
- **Returns:** `sent: false` when no mail went out: the address is taken, too many requests, or the mail failed; and the resource.
- **Throws:** `403` - signup or member signin is switched off, the resource is not open for signup, or the domain is refused
- **Throws:** `400` - not a valid address, a `+` tag or a role address the settings refuse, or an unknown gender
- **Note:** Do not show `sent` to the visitor: it tells whether the address has an account.
- **Note:** A new request invalidates the links mailed before for the address. The link is valid for two hours unless `expiry_minutes` says otherwise.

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

<a id="token-access-verify"></a>

**`token/access/verify`**

```ts
utility.hook["token/access/verify"](token: string): APIToken | null
```

Returns the access token a secret belongs to, without the secret, or `null` when there is none or it expired.

- **Types:** [APIToken](types.md#apitoken)
- **Note:** It does not check whether the API, the member or their business is active.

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

<a id="token-delete"></a>

**`token/delete`** - records `<resource>.token.delete`

```ts
utility.hook["token/delete"](tokenUuid: ResourceUUID, options?: EventHookOptions): Promise<void>
```

Deletes a token of any type by its uuid. A member token stops opening the API at once.

- **Types:** [ResourceUUID](types.md#resourceuuid), [EventHookOptions](types.md#eventhookoptions)
- **Note:** Only `access` and `generic` tokens record the event, on the holder; `options.event: false` records nothing. An unknown uuid is no error.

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

<a id="token-generic-verify"></a>

**`token/generic/verify`**

```ts
utility.hook["token/generic/verify"](scope: string, token: string): Omit<Token, "token"> | null
```

Returns the generic token a secret belongs to, without the secret, when it was created for `scope` and has not expired; else `null`.

- **Types:** [Token](types.md#token)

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
- **Throws:** A message naming the problem - an unknown `type`, a `code` with other characters than lower case letters, digits, `-` and `_` or one already taken, no `name`, an address without `http://` or `https://`, an unknown capability, or a value out of range (temperature 0 to 2, timeout 1 to 3600 seconds, budgets whole numbers of at least 0)

<a id="ai-instance-delete"></a>

**`ai_instance/delete`** - records `ai_instance.delete`

```ts
utility.hook["ai_instance/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes an item of [AI instances](resources.md#ai-instances) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

<a id="ai-instance-models"></a>

**`ai_instance/models`**

```ts
utility.hook["ai_instance/models"](uuid: ResourceUUID): Promise<string[]>
```

Reads the models the endpoint of an AI instance offers, stores the list with the instance and returns it. Works for an inactive instance and one without a model, so a new instance can choose its first one.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `can not find ai instance with uuid …` - no instance has this uuid
- **Throws:** `ai_timeout`, `ai_unreachable`, `ai_provider_error` - the endpoint failed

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

<a id="ai-instance-update"></a>

**`ai_instance/update`** - records `ai_instance.update`

```ts
utility.hook["ai_instance/update"](aiInstanceData: AiInstanceUpdate): Promise<AiInstance>
```

Saves the settings given of an AI instance, found by its `uuid`, and returns it. `type`, `code` and `name` are required every time; a setting left out keeps its value, `api_key: null` removes the key.

- **Types:** [AiInstanceUpdate](types.md#aiinstanceupdate), [AiInstance](types.md#aiinstance)
- **Throws:** `can not find ai instance with uuid …`, or the messages of `ai_instance/create`
- **Note:** `config` (headers, provider options) replaces the stored one as a whole.
- **Note:** `default: true` takes the default from every other instance.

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
- **Throws:** `ai_instance_missing`, `ai_instance_inactive` - no active instance fits, or the named one does not exist or is inactive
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

<a id="ai-instance-get"></a>

**`ai/instance/get`**

```ts
utility.hook["ai/instance/get"](code: string): Promise<AiInstancePublic | null>
```

Returns the active AI instance with the ID `code`, without its key and address.

- **Types:** [AiInstancePublic](types.md#aiinstancepublic)
- **Returns:** `{ code, name, type, model, capability, purpose, default, data_policy }`, or `null` for an unknown or inactive instance.

<a id="ai-instance-list"></a>

**`ai/instance/list`**

```ts
utility.hook["ai/instance/list"](): Promise<AiInstancePublic[]>
```

Returns the active AI instances and what they are able to do, without their keys and addresses.

- **Types:** [AiInstancePublic](types.md#aiinstancepublic)
- **Returns:** One `{ code, name, type, model, capability, purpose, default, data_policy }` per active instance.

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

<a id="user-delete"></a>

**`user/delete`** - records `user.delete`

```ts
utility.hook["user/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a user by its uuid, with its passkeys, its two-factor authentication and its media.

- **Types:** [ResourceUUID](types.md#resourceuuid)

<a id="user-update"></a>

**`user/update`** - records `user.update`

```ts
utility.hook["user/update"](userData: UserUpdate): Promise<User>
```

Saves a user, found by its `uuid`, and returns it. Pass the whole user: `gender_uuid`, `business_uuid` and `role_uuid` left out become empty and `active` becomes false.

- **Types:** [UserUpdate](types.md#userupdate), [User](types.md#user)
- **Note:** `config` is not saved, and the password stays as it is.

### Roles

The fields, the API and the events of roles are in [resources.md](resources.md#roles).

<a id="role-create"></a>

**`role/create`** - records `role.create`

```ts
utility.hook["role/create"](roleData: RoleInsert): Promise<Role>
```

Creates an item of [Roles](resources.md#roles) from the fields given and returns it.

- **Types:** [RoleInsert](types.md#roleinsert), [Role](types.md#role)

<a id="role-delete"></a>

**`role/delete`** - records `role.delete`

```ts
utility.hook["role/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes an item of [Roles](resources.md#roles) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

<a id="role-update"></a>

**`role/update`** - records `role.update`

```ts
utility.hook["role/update"](roleData: RoleUpdate): Promise<Role>
```

Saves the `code`, the `name` and the components of a role, found by its `uuid`, and returns it. `component`, a list of uuids, replaces the components of the role: left out, the role keeps none.

- **Types:** [RoleUpdate](types.md#roleupdate), [Role](types.md#role)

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

<a id="api-delete"></a>

**`api/delete`** - records `api.delete`

```ts
utility.hook["api/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes an API key by its uuid, with its access tokens: requests with them are refused from then on.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `can not find api with uuid …` - no key has this uuid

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

<a id="webhook-delete"></a>

**`webhook/delete`** - records `webhook.delete`

```ts
utility.hook["webhook/delete"](webhookUuid: ResourceUUID): Promise<void>
```

Deletes a webhook by its uuid, with the log of its deliveries.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `can not find webhook with uuid …`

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

<a id="webhook-update"></a>

**`webhook/update`** - records `webhook.update`

```ts
utility.hook["webhook/update"](webhookData: WebhookUpdate): Promise<Webhook>
```

Saves an item of [Webhooks](resources.md#webhooks), found by its `uuid`, and returns it. Pass the whole item: a field left out is emptied or set to its default.

- **Types:** [WebhookUpdate](types.md#webhookupdate), [Webhook](types.md#webhook)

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

<a id="mailbox-delete"></a>

**`mailbox/delete`** - records `mailbox.delete`

```ts
utility.hook["mailbox/delete"](uuid: ResourceUUID): Promise<void>
```

Deletes a mailbox by its uuid. If it was the default, another mailbox becomes the default.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `at least one other mailbox needs to be defined to become the default one` - it is the last mailbox
- **Throws:** `can not find mailbox data in cache` - no mailbox has this uuid

<a id="mailbox-update"></a>

**`mailbox/update`** - records `mailbox.update`

```ts
utility.hook["mailbox/update"](mailboxData: MailboxUpdate): Promise<Mailbox>
```

Saves a mailbox, found by its `uuid`, and returns it. Pass the whole mailbox: fields left out are reset - no `password` removes the stored one, `port` becomes 465, `secure` true and `active` false.

- **Types:** [MailboxUpdate](types.md#mailboxupdate), [Mailbox](types.md#mailbox)
- **Note:** `default: true` takes the default from the other mailbox; while there is no default mailbox, this one becomes it.

### Scripts

The fields, the API and the events of scripts are in [resources.md](resources.md#scripts).

<a id="script-create"></a>

**`script/create`** - records `script.create`

```ts
utility.hook["script/create"](scriptData: ScriptInsert): Promise<Script>
```

Creates a script from the fields given and returns it. Its cookies and pages are set with `script/update`.

- **Types:** [ScriptInsert](types.md#scriptinsert), [Script](types.md#script)

<a id="script-delete"></a>

**`script/delete`** - records `script.delete`

```ts
utility.hook["script/delete"](scriptUuid: ResourceUUID): Promise<void>
```

Deletes an item of [Scripts](resources.md#scripts) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

<a id="script-update"></a>

**`script/update`** - records `script.update`

```ts
utility.hook["script/update"](scriptData: ScriptUpdate): Promise<Script>
```

Saves a script, found by its `uuid`, and returns it. Pass the whole script: `description` left out becomes empty and `active` false; `cookie` and `page`, lists of uuids, replace the cookies and pages of the script - left out, it has none.

- **Types:** [ScriptUpdate](types.md#scriptupdate), [Script](types.md#script)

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

<a id="cookie-create"></a>

**`cookie/create`** - records `cookie.create`

```ts
utility.hook["cookie/create"](cookieData: CookieInsert): Promise<Cookie>
```

Creates an item of [Cookies](resources.md#cookies) from the fields given and returns it.

- **Types:** [CookieInsert](types.md#cookieinsert), [Cookie](types.md#cookie)

<a id="cookie-delete"></a>

**`cookie/delete`** - records `cookie.delete`

```ts
utility.hook["cookie/delete"](cookieUuid: ResourceUUID): Promise<void>
```

Deletes an item of [Cookies](resources.md#cookies) by its uuid.

- **Types:** [ResourceUUID](types.md#resourceuuid)

<a id="cookie-update"></a>

**`cookie/update`** - records `cookie.update`

```ts
utility.hook["cookie/update"](cookieData: CookieUpdate): Promise<Cookie>
```

Saves a cookie, found by its `uuid`, and returns it. Pass the whole cookie: `description` and `business_uuid` left out become empty, `necessary` and `active` become false.

- **Types:** [CookieUpdate](types.md#cookieupdate), [Cookie](types.md#cookie)
- **Throws:** `invalid type …` - `type` is not `essential`, `functional`, `performance` or `marketing`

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

<a id="setting-core-update-brand"></a>

**`setting/core/update-brand`** - records `setting.update`

```ts
utility.hook["setting/core/update-brand"](brandData: SettingCoreBrand): Promise<SettingCoreBrand>
```

Sets the business of the brand to `brandData.business.uuid` (or `null`) and returns the brand settings.

- **Types:** [SettingCoreBrand](types.md#settingcorebrand)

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

<a id="setting-core-update-link"></a>

**`setting/core/update-link`** - records `setting.update`

```ts
utility.hook["setting/core/update-link"](linkData: SettingCoreLink): Promise<SettingCoreLink>
```

Replaces the address settings - `root.name`, `root.url` and `backend.namespace`, the first part of every address of the backend - and returns them. A new namespace takes effect at once: the backend moves to it.

- **Types:** [SettingCoreLink](types.md#settingcorelink)
- **Throws:** `invalid empty value`, `invalid character`, `reserved`, `… with slug … already exists` - `backend.namespace` is empty, holds spaces, `,`, `_`, `/`, `.`, umlauts or `ß`, or is taken
- **Note:** `root.url` is stored as given, without a check.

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

<a id="setting-core-update-social"></a>

**`setting/core/update-social`** - records `setting.update`

```ts
utility.hook["setting/core/update-social"](
    socialData: SettingCoreSocial
): Promise<SettingCoreSocial>
```

Replaces the social media settings with `socialData` and returns them.

- **Types:** [SettingCoreSocial](types.md#settingcoresocial)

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

### Themes

The fields, the API and the events of themes are in [resources.md](resources.md#themes).

<a id="theme-set-active"></a>

**`theme/set-active`** - records `theme.update`

```ts
utility.hook["theme/set-active"](themeUuid: ResourceUUID): Promise<void>
```

Makes the theme `themeUuid` the active one and every other inactive, then reads its `config.json` and its extensions and rebuilds the caches, the template engine and the sessions.

- **Types:** [ResourceUUID](types.md#resourceuuid)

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

<a id="backup-delete"></a>

**`backup/delete`** - records `backup.delete`

```ts
utility.hook["backup/delete"](backupUuid: ResourceUUID): Promise<void>
```

Deletes a backup by its uuid, with its file.

- **Types:** [ResourceUUID](types.md#resourceuuid)
- **Throws:** `backup with uuid … not found` - no backup has this uuid

<a id="backup-restore"></a>

**`backup/restore`**

```ts
utility.hook["backup/restore"](
    backupData: BackupDataset,
    options?: {
        ignore_unknown_fields?: boolean;
        behavior?: "overwrite" | "merge";
        clear_timestamp?: boolean;
        passphrase?: string | null;
    }
): Promise<void>
```

Restores `backupData`, the content of a backup file: creates the custom resources and fields of the backup that are missing, inserts its records table by table, then encrypts every encrypted value again with the key of this instance and rebuilds the caches.

- **Types:** [BackupDataset](types.md#backupdataset)
- **Throws:** `the backup needs its passphrase …` - its keys are not in the keyring and `options.passphrase` is missing
- **Throws:** `the backup needs the key(s) …` - the keys are still missing, e.g. the backup was downloaded without them
- **Note:** `behavior`: `merge` (default) keeps what exists and inserts the records; `overwrite` empties every table of the backup first and, unless `ignore_unknown_fields`, deletes its fields. `ignore_unknown_fields` leaves out properties of fields this instance lacks instead of creating the fields. `clear_timestamp` sets `created_at` and `updated_at` to now.
- **Note:** A record that can not be inserted, e.g. one that exists already, is skipped without an error. `created_by` of every record becomes `backup_restore`. See [operations.md](operations.md#backups) and [secrets.md](secrets.md#backups-and-keys).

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

### Setup

<a id="setup-complete"></a>

**`setup/complete`**

```ts
utility.hook["setup/complete"](): Promise<boolean>
```

Checks that the setup is done - a user, a default mailbox, the available languages, the name and address of the website, the address and the language confirmed - and marks it complete. A completed setup stays completed.

- **Returns:** `true`.
- **Throws:** `no user defined`, `no default mailbox defined`, `no default language defined`, `invalid root data`, `address not confirmed`, `language not confirmed` - the first step missing

## System and utilities

[Events](#events) · [Reading resources](#reading-resources) · [Barcodes and QR codes](#barcodes-and-qr-codes) · [Utilities](#utilities)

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

<a id="event-delete"></a>

**`event/delete`**

```ts
utility.hook["event/delete"](uuid: ResourceUUID, source: EventSource): Promise<void>
```

Deletes an event an extension recorded. Only the extension named as `source` may delete its own events.

- **Types:** [ResourceUUID](types.md#resourceuuid), [EventSource](types.md#eventsource)
- **Throws:** `event with uuid … not found`
- **Throws:** `event with uuid … does not belong to …` - `source` is `core` or another extension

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

- **Types:** [ResourceUUID](types.md#resourceuuid), [EventUpdate](types.md#eventupdate), [EventSource](types.md#eventsource), [Event](types.md#event)
- **Throws:** `event with uuid … not found`
- **Throws:** `event with uuid … does not belong to …` - `source` is `core` or another extension
- **Throws:** The checks of `event/create` on the type and the data
- **Note:** Sends nothing to webhooks or handlers again.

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

<a id="render-qr-code"></a>

**`render/qr-code`**

```ts
utility.hook["render/qr-code"](): Promise<void>
```

Does nothing. Use `render/barcode` with the type `QR`.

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

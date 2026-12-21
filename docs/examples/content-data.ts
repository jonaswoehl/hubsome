// the examples of the hooks of the files, the custom resources and their items, the translations, the share links and
// the search of the backend for docs/hooks.md - checked by the compiler (npm run docs:examples), never run. what lies
// between `// #region <hook>` and `// #endregion` is shown with the hook, the comment `// →` is what it returns
import type { ContextShared, File, Resource, ResourceUUID, SharedTemplate, ShareLink, Theme } from "@hubsome/types";

import fs from "node:fs";
import path from "node:path";

declare const utility: ContextShared;
declare const memberUuid: ResourceUUID;
declare const eventUuid: ResourceUUID;
declare const postUuid: ResourceUUID;
declare const fileUuid: ResourceUUID;
declare const shareUuid: ResourceUUID;
declare const termUuid: ResourceUUID;
declare const resourceUuid: ResourceUUID;
declare const tagUuid: ResourceUUID;
declare const pdf: Buffer;
declare const token: string;

// ----------
// files
// ----------

export async function fileFileCreateDirectory(): Promise<void> {
    // #region file/file/create-directory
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
    // #endregion
    void (directory satisfies File);
}

export async function fileFileCreateFile(): Promise<void> {
    // #region file/file/create-file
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
    // #endregion
    void (file satisfies File);
}

export async function fileMediaCreateDirectory(): Promise<void> {
    // #region file/media/create-directory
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
    // #endregion
    void (directory satisfies File);
}

export async function fileMediaCreateFile(): Promise<void> {
    // #region file/media/create-file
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
    // #endregion
}

export async function fileMediaDeleteForResource(): Promise<void> {
    // #region file/media/delete-for-resource
    // the avatar of a member, with all its sizes - records member.media.delete
    await utility.hook["file/media/delete-for-resource"]("member", memberUuid, "avatar");
    // every media of an item an extension deletes itself - without an event of its own
    await utility.hook["file/media/delete-for-resource"]("event", eventUuid, null, { event: false });
    // → nothing
    // #endregion
}

export async function fileMediaGet(): Promise<void> {
    // #region file/media/get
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
    // #endregion
    void url;
}

export async function fileMediaGetForResource(): Promise<void> {
    // #region file/media/get-for-resource
    // the uuids of the files of the cover of a post - every size and format
    const cover = await utility.hook["file/media/get-for-resource"]("post", postUuid, "cover");
    // → ["8e21…", "a0c4…", …] - or null when the post has no cover
    // the files of every media of every item of the custom resource event
    const all = await utility.hook["file/media/get-for-resource"]("event");
    // #endregion
    void cover;
    void all;
}

export async function fileMediaGetOriginal(): Promise<void> {
    // #region file/media/get-original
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
    // #endregion
}

export async function fileSharedDelete(): Promise<void> {
    // #region file/shared/delete
    // a file of the file browser - a folder goes with everything in it
    await utility.hook["file/shared/delete"](fileUuid);
    // many in a row: refresh what the website and the sessions see only with the last one
    const old = ["6a2f0c1e-9b8d-4e7a-a3c5-1f0e9d8c7b62", "d41e7b20-3c9a-4f86-b5d1-0a2e4c6f8b93"];
    for (const [index, uuid] of old.entries()) {
        await utility.hook["file/shared/delete"](uuid, { cache_rebuild: index === old.length - 1 });
    }
    // → nothing
    // #endregion
}

export async function fileSharedGetRecurring(): Promise<void> {
    // #region file/shared/get-recurring
    // every file and folder below a folder, on every level - a file holds nothing
    const recurring = await utility.hook["file/shared/get-recurring"](fileUuid);
    // → ["3f2c…", "9a1e…", …]
    // #endregion
    void recurring;
}

export async function fileSharedMove(): Promise<void> {
    // #region file/shared/move
    // a file into the folder /documents/archive - a folder, or its path. files only, not folders
    const file = utility.hook["cache/get-resource-by-key"]<File>("file", "uuid", fileUuid);
    const moved = await utility.hook["file/shared/move"](file, "/documents/archive");
    // → { uuid: "4f19…", name: "invoice-1042", path: "/documents/archive", … } - the same uuid
    // #endregion
    void (moved satisfies File);
}

export async function fileSharedReplace(): Promise<void> {
    // #region file/shared/replace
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
    // #endregion
    void (replaced satisfies File);
}

export async function fileSharedUpdate(): Promise<void> {
    // #region file/shared/update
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
    // #endregion
    void (updated satisfies File);
}

export async function fileTableCreate(): Promise<void> {
    // #region file/table/create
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
    // #endregion
}

export async function fileTableRead(xlsx: Buffer): Promise<void> {
    // #region file/table/read
    // the rows of the first sheet of an uploaded xlsx - a workbook of ExcelJS
    const workbook = await utility.hook["file/table/read"](xlsx, "xlsx");
    const row: unknown[][] = [];
    workbook.worksheets[0]?.eachRow(item => {
        row.push((item.values as unknown[]).slice(1));
    });
    // → [["Name", "Email", "Seats"], ["Ada Lovelace", "ada@example.com", 2], …]
    // #endregion
    void row;
}

export async function fileThemeCreate(zip: Buffer): Promise<void> {
    // #region file/theme/create
    // installs a theme from its zip archive - with config.json, views/ and views/layouts/ - inactive
    const { uuid: created_by } = utility.session.getIssuer();
    const theme = await utility.hook["file/theme/create"](zip, created_by);
    // → { uuid: "f2d9…", name: "aurora", version: "1.0.0", active: false, file: { path_absolute: "/…/aurora", … }, … }
    // activating it is theme/set-active
    // #endregion
    void (theme satisfies Theme);
}

// ----------
// the custom resources
// ----------

export async function resourceCreate(): Promise<void> {
    // #region resource/create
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
    // #endregion
    void (resource satisfies Resource);
}

export async function resourceDelete(): Promise<void> {
    // #region resource/delete
    // a custom resource with its table: every item, its fields and the media of its items are gone
    await utility.hook["resource/delete"](resourceUuid);
    // → nothing
    // #endregion
}

export async function resourceUpdate(): Promise<void> {
    // #region resource/update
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
    // #endregion
    void (resource satisfies Resource);
}

// ----------
// the items of the custom resources
// ----------

export async function sharedDelete(): Promise<void> {
    // #region shared/delete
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
    // #endregion
}

export async function sharedInitialize(): Promise<void> {
    // #region shared/initialize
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
    // #endregion
    void event;
}

export async function sharedPatch(): Promise<void> {
    // #region shared/patch
    // changes single values of an item - the rest is taken over from the stored one, unlike shared/update
    const { uuid: updated_by } = utility.session.getIssuer();
    const event = await utility.hook["shared/patch"](eventUuid, "event", { seats: 80, published: false }, { updated_by });
    // → { uuid: "77c2…", slug: "summer-party", published: false, title: "Summer party", seats: 80, … }
    // #endregion
    void (event satisfies SharedTemplate);
}

export async function sharedUpdate(): Promise<void> {
    // #region shared/update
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
    // #endregion
    void (event satisfies SharedTemplate);
}

export async function sharedUpdatePassword(password: string): Promise<void> {
    // #region shared/update-password
    // a new password for the member of the session - every other session of the member ends, its app and device
    // tokens are revoked. null removes the password and the second factor
    const session = utility.session;
    const { resource, uuid } = session.getIssuer();
    await utility.hook["shared/update-password"](resource, uuid, password, { session_keep: session.id });
    // → nothing - throws when the password is shorter than PASSWORD_LENGTH_MIN (8 by default)
    // #endregion
}

export async function sharedVerifyPassword(current: string, password: string): Promise<void> {
    // #region shared/verify-password
    // the current password before a new one is set - every call counts as a try of a signin
    const session = utility.session;
    const { resource, uuid } = session.getIssuer();
    const valid = await utility.hook["shared/verify-password"](resource, uuid, current, session.id);
    // → true, or false - throws 429 after 10 tries of the account or 30 of the session within 15 minutes
    if (valid) {
        await utility.hook["shared/update-password"](resource, uuid, password, { session_keep: session.id });
    }
    // #endregion
}

// ----------
// the translations
// ----------

export async function localeInitialize(): Promise<void> {
    // #region locale/initialize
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
    // #endregion
}

export async function localeUpdate(): Promise<void> {
    // #region locale/update
    // the translations of one term, by its uuid - null removes one
    await utility.hook["locale/update"]([
        { uuid: termUuid, locale: "de", value: "Sommerfest" },
        { uuid: termUuid, locale: "fr", value: null }
    ]);
    // → nothing
    // #endregion
}

// ----------
// the share links
// ----------

export async function shareCreate(): Promise<void> {
    // #region share/create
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
    // #endregion
    void (share satisfies ShareLink);
}

export async function shareDelete(): Promise<void> {
    // #region share/delete
    // revokes a share link - it stops working at once
    const { uuid } = utility.session.getIssuer();
    await utility.hook["share/delete"](shareUuid, { event: { created_by: uuid } });
    // → nothing
    // #endregion
}

export async function shareDeleteByResource(): Promise<void> {
    // #region share/delete-by-resource
    // an extension deletes an item it shared: deleting the item does not delete its share links
    await utility.hook["share/delete-by-resource"]("event", eventUuid);
    await utility.hook["shared/delete"](eventUuid, "event");
    // → nothing
    // #endregion
}

export async function shareGetByResource(): Promise<void> {
    // #region share/get-by-resource
    // the share links of an item, oldest first - the expired ones as well
    const share = await utility.hook["share/get-by-resource"]("event", eventUuid);
    const active = share.filter(item => !item.expires_at || new Date(item.expires_at) > new Date());
    // → [{ uuid: "1e8b…", name: "Summer party for the press", url: "/share?token=Xk3…", expires_at: …, … }]
    // #endregion
    void active;
}

export async function shareResolve(): Promise<void> {
    // #region share/resolve
    // the item a share link opens - throws 404 when the token is unknown or expired or the item is gone
    const { share, data } = await utility.hook["share/resolve"](token);
    // → { share: { uuid: "1e8b…", resource: "event", message: "The program as of today", … },
    //     data: { uuid: "77c2…", title: "Summer party", … } } - data is null for a file or a directory
    // #endregion
    void share;
    void data;
}

export async function shareUpdate(): Promise<void> {
    // #region share/update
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
    // #endregion
    void (share satisfies ShareLink);
}

// ----------
// the search of the backend
// ----------

export async function searchBackend(): Promise<void> {
    // #region search/backend
    // every page, post and event containing "summer" - it checks no permission, so filter the results before
    // handing them on
    const result = await utility.hook["search/backend"]("summer", { resource: ["page", "post", "event"] });
    // → { page: [{ uuid: "5c1f…", title: "Summer opening hours", … }], post: [], event: [{ uuid: "77c2…", … }] }
    // #endregion
    void result;
}

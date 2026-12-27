// the examples of the hooks of the pages, posts, collections, tags, navigations, variables, templates and fields for
// docs/hooks.md - checked by the compiler (npm run docs:examples), never run. what lies between `// #region <hook>` and
// `// #endregion` is shown with the hook, the comment `// →` is what it returns.
//
// `created_by` / `updated_by` name who writes: an extension passes its code. within a listener or an api request they
// may be left out - hubsome takes the one of the event then
import type {
    Collection,
    ContextShared,
    Field,
    Global,
    Navigation,
    Page,
    Post,
    ResourceUUID,
    Tag,
    Template
} from "@hubsome/types";

import fs from "node:fs/promises";
import path from "node:path";

declare const utility: ContextShared;
declare const pageUuid: ResourceUUID;
declare const postUuid: ResourceUUID;
declare const collectionUuid: ResourceUUID;
declare const tagUuid: ResourceUUID;
declare const navigationUuid: ResourceUUID;
declare const sectionUuid: ResourceUUID;
declare const globalUuid: ResourceUUID;
declare const templateUuid: ResourceUUID;
declare const fieldUuid: ResourceUUID;
declare const eventUuid: ResourceUUID;
declare const authorUuid: ResourceUUID;

const EXTENSION = "club";

// ----------
// pages
// ----------

export async function pageCreate(): Promise<void> {
    // #region page/create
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
    // #endregion
    void (page satisfies Page);
}

export async function pageUpdate(): Promise<void> {
    // #region page/update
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
    // #endregion
    void field;
    void updated;
}

export async function pageDelete(): Promise<void> {
    // #region page/delete
    // the pages index, signin, signup, share and status can not be deleted
    await utility.hook["page/delete"](pageUuid);
    // → nothing
    // #endregion
}

// ----------
// posts
// ----------

export async function postCreate(): Promise<void> {
    // #region post/create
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
    // #endregion
    void (post satisfies Post);
}

export async function postUpdate(): Promise<void> {
    // #region post/update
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
    // #endregion
    void [author, field];
    void updated;
}

export async function postDelete(): Promise<void> {
    // #region post/delete
    await utility.hook["post/delete"](postUuid);
    // → nothing
    // #endregion
}

// ----------
// collections
// ----------

export async function collectionCreate(): Promise<void> {
    // #region collection/create
    // a collection of posts - a post in it is found at /news/<slug of the post>
    const collection = await utility.hook["collection/create"]({
        slug: "news",
        type: "post",
        published: true,
        created_by: EXTENSION
    });
    // → { uuid: "7e20…", slug: "news", type: "post", published: true, default: false, … }
    // #endregion
    void (collection satisfies Collection);
}

export async function collectionUpdate(): Promise<void> {
    // #region collection/update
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
    // #endregion
    void updated;
}

export async function collectionDelete(): Promise<void> {
    // #region collection/delete
    // its pages and posts stay - at an address without the collection
    await utility.hook["collection/delete"](collectionUuid);
    // → nothing
    // #endregion
}

// ----------
// tags
// ----------

export async function tagCreate(): Promise<void> {
    // #region tag/create
    // an internal tag is for the backend and extensions only - it is not delivered to themes and the api
    const tag = await utility.hook["tag/create"]({
        name: "Events",
        slug: "events",
        internal: false,
        published: true,
        created_by: EXTENSION
    });
    // → { uuid: "c09a…", name: "Events", slug: "events", internal: false, published: true, description: null, … }
    // #endregion
    void (tag satisfies Tag);
}

export async function tagUpdate(): Promise<void> {
    // #region tag/update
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
    // #endregion
    void updated;
}

export async function tagDelete(): Promise<void> {
    // #region tag/delete
    await utility.hook["tag/delete"](tagUuid);
    // → nothing
    // #endregion
}

// ----------
// navigations and their sections
// ----------

export async function navigationCreate(): Promise<void> {
    // #region navigation/create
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
    // #endregion
    void (navigation satisfies Navigation);
}

export async function navigationUpdate(): Promise<void> {
    // #region navigation/update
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
    // #endregion
    void updated;
}

export async function navigationDelete(): Promise<void> {
    // #region navigation/delete
    // its sections go with it, its pages and posts stay
    await utility.hook["navigation/delete"](navigationUuid);
    // → nothing
    // #endregion
}

export async function sectionCreate(): Promise<void> {
    // #region section/create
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
    // #endregion
    void section;
}

export async function sectionUpdate(): Promise<void> {
    // #region section/update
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
    // #endregion
    void section;
}

export async function sectionDelete(): Promise<void> {
    // #region section/delete
    await utility.hook["section/delete"](sectionUuid);
    // → nothing - the theme sees the change after the next navigation/update
    // #endregion
}

// ----------
// variables
// ----------

export async function globalCreate(): Promise<void> {
    // #region global/create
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
    // #endregion
    void (global satisfies Global | void);
}

export async function globalUpdate(): Promise<void> {
    // #region global/update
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
    // #endregion
    void updated;
}

export async function globalDelete(): Promise<void> {
    // #region global/delete
    await utility.hook["global/delete"](globalUuid);
    // → nothing
    // #endregion
}

// ----------
// templates
// ----------

export async function templateCreate(): Promise<void> {
    // #region template/create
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
    // #endregion
    void (template satisfies Template);
}

export async function templateInitialize(): Promise<void> {
    // #region template/initialize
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
    // #endregion
    void template;
}

export async function templateUpdate(): Promise<void> {
    // #region template/update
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
    // #endregion
    void updated;
}

export async function templateValidate(): Promise<void> {
    // #region template/validate
    // before the mail of the signin is changed: its html has to render the signin token, else it carries no link
    const template = utility.hook["cache/get-resource-by-key"]<Template>("template", "code", "signin");
    const html = "<p>Hello,</p><p><a href=\"{{signin.url}}\">Sign in</a></p>";
    // throws "signin token not part of rendered template" when the link is missing - then do not save it
    await utility.hook["template/validate"]({ ...template, html });
    // → nothing when the template is fine
    // #endregion
}

export async function templateDelete(): Promise<void> {
    // #region template/delete
    // a template hubsome ships can not be deleted - a partial is no longer available to the website
    await utility.hook["template/delete"](templateUuid);
    // → nothing
    // #endregion
}

// ----------
// fields
// ----------

export async function fieldCreate(): Promise<void> {
    // #region field/create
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
    // #endregion
    void (field satisfies Field);
}

export async function fieldInitialize(): Promise<void> {
    // #region field/initialize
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
    // #endregion
    void field;
}

export async function fieldUpdate(): Promise<void> {
    // #region field/update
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
    // #endregion
    void updated;
}

export async function fieldDelete(): Promise<void> {
    // #region field/delete
    // with its column and every value in it - of a media field, the images of every item as well
    await utility.hook["field/delete"](fieldUuid);
    // → nothing
    // #endregion
}

export async function fieldMultiMediaCreate(): Promise<void> {
    // #region field/multi-media/create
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
    // #endregion
    void name;
}

export function fieldMultiMediaGet(): void {
    // #region field/multi-media/get
    // the photos of the gallery of an event, in the order they were added - synchronous
    const image = utility.hook["field/multi-media/get"]("event", eventUuid, "gallery");
    const thumbnail = image.map(item => item.size["s"] ?? item.url);
    // → [{ uuid: "d1a7…", name: "1783090800000-4f9c2a1b", url: "https://…/party.webp",
    //      size: { s: "https://…", m: "https://…", l: "https://…" }, created_at: "2027-07-04T09:12:00.000Z" }]
    // #endregion
    void thumbnail;
}

export async function fieldMultiMediaDelete(name: string): Promise<void> {
    // #region field/multi-media/delete
    // one photo of the gallery, with all its sizes - by the name field/multi-media/create returned
    await utility.hook["field/multi-media/delete"]("event", eventUuid, "gallery", name);
    // → nothing
    // #endregion
}

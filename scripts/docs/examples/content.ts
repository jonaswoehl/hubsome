// the examples of the hooks of the content for docs/hooks.md - checked by the compiler (npm run docs:examples), never
// run. what lies between `// #region <hook>` and `// #endregion` is shown with the hook, the comment `// →` is what it
// returns
import type { ContextShared, Page, SharedTemplate } from "@hubsome/types";

import path from "node:path";

declare const utility: ContextShared;

export function cacheGetResource(): void {
    // #region cache/get-resource
    // the pages in the language of the session - a copy, so that they may be changed
    const page = utility.hook["cache/get-resource"]<Page>("page", utility.locale.getCurrent(), true) ?? [];
    const published = page.filter(item => item.published && !item.search_exclude);
    // → [{ uuid: "5c1f…", slug: "about", title: "About us", url: "/de/about", published: true, tag: [ … ], … }]
    // #endregion
    void published;
}

export function cacheGetResourceByKey(): void {
    // #region cache/get-resource-by-key
    let page: Page | null;
    try {
        page = utility.hook["cache/get-resource-by-key"]<Page>("page", "slug", "support");
        // → { uuid: "9a0e…", slug: "support", title: "Support", url: "/support", html: "<section>…", … }
    } catch {
        // no page has this slug - or, under member access, its member may not read it
        page = null;
    }
    // #endregion
    void page;
}

export async function pageInitialize(): Promise<void> {
    // #region page/initialize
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
    // #endregion
}

export async function resourceInitialize(): Promise<void> {
    // #region resource/initialize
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
    // #endregion
    void resource;
}

export async function sharedCreate(): Promise<void> {
    // #region shared/create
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
    // #endregion
    void (event satisfies SharedTemplate);
}

export async function searchFrontend(query: string): Promise<void> {
    // #region search/frontend
    // a search box of a theme: what the visitor of the session may see, at most 5 pages and 5 posts
    const result = await utility.hook["search/frontend"](utility.session.id, query, {
        core: true,
        resource: ["page", "post"],
        limit_resource: 5
    });
    // → { page: [{ uuid: "5c1f…", title: "About us", url: "/about", … }], post: [] }
    // #endregion
    void result;
}

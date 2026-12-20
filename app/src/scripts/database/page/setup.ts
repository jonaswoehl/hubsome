import type { Page, DatabaseTableDefinition, PageInsert } from "@types";

import { create } from "@src/scripts/shared/uuid.js";
import { editorCardHtml } from "@src/scripts/editor/editor.js";
import fieldValidateProperty from "@src/scripts/hook/field/validate-property.js";

class Insert implements PageInsert {
    uuid: Page["uuid"];
    slug: PageInsert["slug"];
    title: PageInsert["title"];
    default: true;
    published: true;
    restricted?: false;
    search_exclude?: Page["search_exclude"];
    sitemap_exclude?: Page["sitemap_exclude"];
    created_by: "setup";
    constructor(
        slug: Page["slug"],
        title: Page["title"],
        searchExclude: Page["search_exclude"],
        sitemapExclude: Page["sitemap_exclude"]
    ) {
        this.uuid = create();
        this.slug = slug;
        this.title = title;
        this.default = true;
        this.published = true;
        this.restricted = false;
        this.search_exclude = searchExclude;
        this.sitemap_exclude = sitemapExclude;
        this.created_by = "setup";
    }
}

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "SMALLINT(4)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        uuid: {
            type: "VARCHAR(36)",
            required: true,
            unique: true
        },
        slug: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        title: {
            type: "TEXT",
            default: null,
            localize: true
        },
        description: {
            type: "JSONB",
            default: null,
            localize: true,
            editor: {
                card: editorCardHtml
            }
        },
        content: {
            type: "JSONB",
            default: null,
            localize: true
        },
        meta_title: {
            type: "TEXT",
            default: null,
            localize: true
        },
        meta_description: {
            type: "TEXT",
            default: null,
            localize: true
        },
        published: {
            type: "BOOLEAN",
            default: 0
        },
        restricted: {
            type: "BOOLEAN",
            default: 0
        },
        default: {
            type: "BOOLEAN",
            default: 0
        },
        search_exclude: {
            type: "BOOLEAN",
            default: 0
        },
        sitemap_exclude: {
            type: "BOOLEAN",
            default: 0
        },
        param_allow: {
            type: "BOOLEAN",
            default: 0
        },
        config: {
            type: "JSONB",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        created_by: {
            type: "VARCHAR(36)",
            required: true
        },
        published_at: {
            type: "TIMESTAMP",
            default: null
        },
        updated_at: {
            type: "DATETIME",
            default: null,
            on_update: "CURRENT_TIMESTAMP"
        },
        updated_by: {
            type: "VARCHAR(36)",
            default: null
        }
    },
    insert: [
        new Insert("index", "Start", false, false),
        new Insert("signin", "Signin", false, false),
        new Insert("signup", "Signup", true, true),
        new Insert("share", "Share", true, true),
        new Insert("status", "Status", true, true)
    ],
    deleteColumnCheck: async function (name) {
        const isProperty = await fieldValidateProperty("page", name);
        return !isProperty;
    }
};

export default schema;

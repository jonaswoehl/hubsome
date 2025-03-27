import { create } from "../../shared/uuid.js";
import fieldValidateProperty from "../../hook/field/validate-property.js";

class Insert {
    constructor(slug, title, searchExclude, sitemapExclude) {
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

/** @type {import("@hubsome/types").DatabaseTableDefinition} */
export default {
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
            type: "TEXT",
            default: null,
            localize: true
        },
        html: {
            type: "LONGTEXT",
            default: null,
            localize: true
        },
        css: {
            type: "LONGTEXT",
            default: null
        },
        js: {
            type: "LONGTEXT",
            default: null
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
            type: "TEXT",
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
        new Insert("signin", "Anmelden", false, false),
        new Insert("share", "Freigabe", true, true),
        new Insert("status", "Status", true, true)
    ],
    deleteColumnCheck: async function (name) {
        const isProperty = await fieldValidateProperty("page", name);
        return !isProperty;
    }
};

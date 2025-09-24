import type { DatabaseTableDefinition } from "@types";

import fieldValidateProperty from "@src/scripts/hook/field/validate-property.js";

/** @type {import("@hubsome/types").DatabaseTableDefinition} */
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
        excerpt: {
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
        featured: {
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
    deleteColumnCheck: async function (name) {
        const isProperty = await fieldValidateProperty("post", name);
        return !isProperty;
    }
};

export default schema;

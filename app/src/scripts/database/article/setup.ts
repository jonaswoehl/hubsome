import type { DatabaseTableDefinition } from "@types";

import { editorCardHtml } from "@src/scripts/editor/editor.js";

import fieldValidateProperty from "@src/scripts/hook/field/validate-property.js";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "INT(4)",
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
        reference_number: {
            type: "VARCHAR(255)",
            default: null
        },
        name: {
            type: "VARCHAR(255)",
            required: true,
            localize: true
        },
        slug: {
            type: "VARCHAR(50)",
            default: null
        },
        page_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        sitemap_exclude: {
            type: "BOOLEAN",
            default: 0
        },
        version: {
            type: "BOOLEAN",
            default: 0
        },
        published: {
            type: "BOOLEAN",
            default: 0
        },
        description: {
            type: "JSONB",
            default: null,
            localize: true,
            editor: {
                card: editorCardHtml
            }
        },
        price_cost: {
            type: "DECIMAL(15,2)",
            default: 0
        },
        price_sales: {
            type: "DECIMAL(15,2)",
            default: 0
        },
        stock: {
            type: "DECIMAL(15,2)",
            default: 0
        },
        stock_managed: {
            type: "BOOLEAN",
            default: 0
        },
        sold_out_manual: {
            type: "BOOLEAN",
            default: 0
        },
        currency_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        unit_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        tax_rate_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        vendor_uuid: {
            type: "VARCHAR(36)",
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
        const isProperty = await fieldValidateProperty("article", name);
        return !isProperty;
    },
    columnRenamed: {
        // `active` meant whether an item is delivered outside the backend
        active: "published"
    }
};

export default schema;

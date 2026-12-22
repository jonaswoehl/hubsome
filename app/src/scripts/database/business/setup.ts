import type { DatabaseTableDefinition } from "@types";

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
            required: true
        },
        alias: {
            type: "VARCHAR(50)",
            default: null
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
        street: {
            type: "VARCHAR(255)",
            default: null
        },
        street_number: {
            type: "VARCHAR(36)",
            default: null
        },
        postal_code: {
            type: "VARCHAR(36)",
            default: null
        },
        city: {
            type: "VARCHAR(255)",
            default: null
        },
        country_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        website: {
            type: "VARCHAR(50)",
            default: null
        },
        tax_number: {
            type: "VARCHAR(255)",
            default: null
        },
        vat_id: {
            type: "VARCHAR(255)",
            default: null
        },
        email: {
            type: "VARCHAR(255)",
            default: null
        },
        phone: {
            type: "VARCHAR(255)",
            default: null
        },
        bank_holder: {
            type: "VARCHAR(255)",
            default: null
        },
        bank_iban: {
            type: "VARCHAR(50)",
            default: null
        },
        bank_bic: {
            type: "VARCHAR(50)",
            default: null
        },
        active: {
            type: "BOOLEAN",
            default: 0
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
        const isProperty = await fieldValidateProperty("business", name);
        return !isProperty;
    }
};

export default schema;

import type { DatabaseTableDefinition } from "@types";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "BIGINT(4)",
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
            required: true,
            unique: true
        },
        resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        resource: {
            type: "VARCHAR(50)",
            required: true
        },
        shipment_street: {
            type: "VARCHAR(255)",
            default: null
        },
        shipment_street_number: {
            type: "VARCHAR(50)",
            default: null
        },
        shipment_city: {
            type: "VARCHAR(255)",
            default: null
        },
        shipment_postal_code: {
            type: "VARCHAR(50)",
            default: null
        },
        shipment_country_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        invoice_street: {
            type: "VARCHAR(255)",
            default: null
        },
        invoice_street_number: {
            type: "VARCHAR(50)",
            default: null
        },
        invoice_city: {
            type: "VARCHAR(255)",
            default: null
        },
        invoice_postal_code: {
            type: "VARCHAR(50)",
            default: null
        },
        invoice_country_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        drop_shipping: {
            type: "BOOLEAN",
            default: 0
        },
        stock_oversold: {
            type: "BOOLEAN",
            default: 0
        },
        stock_change: {
            type: "JSONB",
            default: null
        },
        stock_released: {
            type: "BOOLEAN",
            default: 0
        },
        status: {
            type: "VARCHAR(50)",
            required: true
        },
        source: {
            type: "VARCHAR(50)",
            required: true
        },
        email: {
            type: "VARCHAR(255)",
            default: null
        },
        invoice_name: {
            type: "VARCHAR(255)",
            default: null
        },
        shipment_name: {
            type: "VARCHAR(255)",
            default: null
        },
        locale: {
            type: "VARCHAR(10)",
            default: null
        },
        payment_method_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        voucher_code: {
            type: "VARCHAR(255)",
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
    }
};

export default schema;

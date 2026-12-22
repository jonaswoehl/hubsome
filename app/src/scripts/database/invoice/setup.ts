import type { DatabaseTableDefinition } from "@types";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "BIGINT",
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
        type: {
            type: "VARCHAR(50)",
            required: true
        },
        order_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        invoice_uuid: {
            type: "VARCHAR(36)",
            default: null,
            unique: true
        },
        data: {
            type: "JSONB",
            required: true
        },
        date: {
            type: "DATE",
            default: null
        },
        due_date: {
            type: "DATE",
            default: null
        },
        paid: {
            type: "BOOLEAN",
            default: null
        },
        currency: {
            type: "VARCHAR(3)",
            default: null
        },
        total_net: {
            type: "DECIMAL(15,2)",
            default: null
        },
        total_gross: {
            type: "DECIMAL(15,2)",
            default: null
        },
        buyer_name: {
            type: "VARCHAR(255)",
            default: null
        },
        buyer_email: {
            type: "VARCHAR(255)",
            default: null
        },
        pdf: {
            type: "BYTEA",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        created_by: {
            type: "VARCHAR(36)",
            required: true
        }
    }
};

export default schema;

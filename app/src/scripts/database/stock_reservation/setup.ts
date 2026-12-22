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
        cart_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        payment_method_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        checkout_id: {
            type: "VARCHAR(255)",
            default: null,
            unique: true
        },
        order_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        stock_change: {
            type: "JSONB",
            required: true
        },
        expires_at: {
            type: "TIMESTAMP",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        }
    }
};

export default schema;

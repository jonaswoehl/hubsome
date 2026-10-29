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
        voucher_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        /** who redeemed it, e.g. member */
        resource: {
            type: "VARCHAR(50)",
            required: true
        },
        resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        /** the order it was redeemed in, if any */
        order_uuid: {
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
        }
    }
};

export default schema;

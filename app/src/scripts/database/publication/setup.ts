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
        resource: {
            type: "VARCHAR(50)",
            required: true
        },
        resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        publish_at: {
            type: "TIMESTAMP",
            default: null
        },
        unpublish_at: {
            type: "TIMESTAMP",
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

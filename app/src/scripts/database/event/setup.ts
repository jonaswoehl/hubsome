import type { DatabaseTableDefinition } from "@types";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "BIGINT(10)",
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
        event: {
            type: "VARCHAR(50)",
            required: true
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        }
    }
};

export default schema;

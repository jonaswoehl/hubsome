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
        title: {
            type: "VARCHAR(100)",
            required: true
        },
        state: {
            type: "JSON",
            required: true
        },
        version: {
            type: "INT(4)",
            required: true,
            default: 1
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
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        updated_by: {
            type: "VARCHAR(36)",
            default: null
        }
    },
    index: [
        {
            column: ["created_by", "updated_at"]
        },
        {
            column: ["updated_at"]
        }
    ]
};

export default schema;

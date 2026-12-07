import type { DatabaseTableDefinition } from "@types";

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
        name: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        code: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        description: {
            type: "TEXT",
            default: null
        },
        type: {
            type: "VARCHAR(16)",
            default: null
        },
        source: {
            type: "TEXT",
            default: null
        },
        defer: {
            type: "BOOLEAN",
            default: 0
        },
        async: {
            type: "BOOLEAN",
            default: 0
        },
        js: {
            type: "TEXT",
            default: null
        },
        html: {
            type: "TEXT",
            default: null
        },
        position: {
            type: "VARCHAR(16)",
            required: true,
            default: "body"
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
    }
};

export default schema;

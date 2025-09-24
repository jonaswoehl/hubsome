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
        title: {
            type: "VARCHAR(50)",
            required: true
        },
        description: {
            type: "VARCHAR(100)",
            default: null
        },
        name: {
            type: "VARCHAR(50)",
            required: true
        },
        email: {
            type: "VARCHAR(50)",
            required: true
        },
        server: {
            type: "VARCHAR(50)",
            required: true
        },
        user: {
            type: "VARCHAR(50)",
            required: true
        },
        password: {
            type: "VARCHAR(200)",
            required: true
        },
        secure: {
            type: "BOOLEAN",
            default: 1
        },
        port: {
            type: "SMALLINT",
            unsigned: true,
            default: 465
        },
        default: {
            type: "BOOLEAN",
            default: 0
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
    check: ["JSON_VALID(config)"]
};

export default schema;

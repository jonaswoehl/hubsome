import type { DatabaseTableDefinition } from "@types";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "SMALLINT(4)",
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
        code: {
            type: "VARCHAR(250)",
            required: true
        },
        resource: {
            type: "VARCHAR(50)",
            required: true
        },
        type: {
            type: "VARCHAR(255)",
            required: true
        },
        source_resource: {
            type: "VARCHAR(50)",
            default: null
        },
        source_option: {
            type: "TEXT",
            default: null
        },
        name: {
            type: "VARCHAR(255)",
            required: true
        },
        description: {
            type: "TEXT",
            default: null
        },
        prefix: {
            type: "VARCHAR(255)",
            default: null
        },
        suffix: {
            type: "VARCHAR(255)",
            default: null
        },
        position: {
            type: "INTEGER",
            default: null
        },
        localize: {
            type: "BOOLEAN",
            default: 0
        },
        api_exclude: {
            type: "BOOLEAN",
            default: 0
        },
        on_delete: {
            type: "VARCHAR(20)",
            default: null
        },
        unique: {
            type: "BOOLEAN",
            default: 0
        },
        required: {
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
    index: [
        {
            column: ["resource", "code"],
            unique: true
        }
    ]
};

export default schema;

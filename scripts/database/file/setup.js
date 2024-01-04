export default {
    column: {
        id: {
            type: "INT(4)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        uuid: {
            type: "VARHCAR(36)",
            required: true,
            unqiue: true
        },
        name: {
            type: "VARCHAR(255)",
            required: true
        },
        display_name: {
            type: "VARCHAR(255)"
        },
        description: {
            type: "VARCHAR(255)"
        },
        kind: {
            type: "VARCHAR(50)",
            required: true
        },
        type: {
            type: "VARCHAR(50)",
            required: true
        },
        path: {
            type: "VARCHAR(255)",
            required: true
        },
        extension: {
            type: "VARCHAR(50)",
            default: null
        },
        size: {
            type: "BIGINT",
            unsigned: true,
            default: null
        },
        version: {
            type: "VARCHAR(50)",
            default: null
        },
        config: {
            type: "TEXT",
            default: null
        },
        active: {
            type: "BOOLEAN",
            default: false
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
}
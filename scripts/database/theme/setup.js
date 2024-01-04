export default {
    column: {
        id: {
            type: "TINYINT(2)",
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
        file_uuid: {
            type: "VARHCAR(36)",
            required: true,
            unqiue: true
        },
        name: {
            type: "VARCHAR(50)",
            required: true
        },
        version: {
            type: "VARCHAR(50)",
            required: true
        },
        description: {
            type: "VARCHAR(255)",
            default: null
        },
        author: {
            type: "VARCHAR(50)",
            required: true
        },
        license: {
            type: "VARCHAR(50)",
            required: true
        },
        config: {
            type: "TEXT",
            default: null
        },
        active: {
            type: "BOOLEAN",
            default: false
        },
        default: {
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
    },
    check: ["JSON_VALID(config)"]
}
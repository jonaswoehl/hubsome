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
        title: {
            type: "TEXT",
            default: null
        },
        conversation: {
            type: "LONGTEXT",
            default: null
        },
        config: {
            type: "TEXT",
            default: null
        },
        status: {
            type: "VARCHAR(50)",
            required: true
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
    check: ["JSON_VALID(conversation)", "JSON_VALID(config)"]
}
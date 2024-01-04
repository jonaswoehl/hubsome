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
        token_uuid: {
            type: "VARHCAR(36)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(255)",
            required: true
        },
        description: {
            type: "VARCHAR(255)",
            required: true
        },
        rate_limit: {
            type: "SMALLINT(5)",
            unsigned: true,
            default: null
        },
        config: {
            type: "TEXT",
            required: true
        },
        active: {
            type: "BOOLEAN",
            required: true,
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
    check: null
}
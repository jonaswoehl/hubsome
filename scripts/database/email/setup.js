export default {
    column: {
        id: {
            type: "SMALLINT(2)",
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
        html: {
            type: "LONGTEXT",
            default: null
        },
        css: {
            type: "LONGTEXT",
            default: null
        },
        text: {
            type: "LONGTEXT",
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
        },
        sent_at: {
            type: "DATETIME",
            default: null
        },
        sent_by: {
            type: "VARCHAR(36)",
            default: null
        }
    }
}
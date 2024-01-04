export default {
    column: {
        id: {
            type: "SMALLINT(4)",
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
        slug: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        description: {
            type: "TEXT",
            default: null
        },
        html: {
            type: "LONGTEXT",
            default: null
        },
        css: {
            type: "LONGTEXT",
            default: null
        },
        js: {
            type: "LONGTEXT",
            default: null
        },
        published: {
            type: "BOOLEAN",
            default: false
        },
        restricted: {
            type: "BOOLEAN",
            default: false
        },
        default: {
            type: "BOOLEAN",
            default: false
        },
        config: {
            type: "TEXT",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        created_by: {
            type: "VARCHAR(36)",
            required: true
        },
        published_at: {
            type: "TIMESTAMP",
            default: null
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
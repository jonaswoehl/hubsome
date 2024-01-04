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
        code: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(255)",
            required: true
        },
        version: {
            type: "VARCHAR(50)",
            required: true
        },
        author: {
            type: "VARCHAR(50)",
            default: null
        },
        data: {
            type: "LONGTEXT",
            default: null
        },
        active: {
            type: "BOOLEAN",
            default: false,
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
    }
}
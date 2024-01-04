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
        resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        resource: {
            type: "VARCHAR(50)",
            required: true
        },
        html: {
            type: "TEXT",
            required: true
        },
        seen: {
            type: "BOOLEAN",
            default: false
        },
        seen_at: {
            type: "DATETIME",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        updated_at: {
            type: "DATETIME",
            default: null,
            on_update: "CURRENT_TIMESTAMP"
        }
    }
}
export default {
    column: {
        id: {
            type: "SMALLINT(4)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        kind: {
            type: "VARHCAR(50)",
            required: true
        },
        type: {
            type: "VARHCAR(50)",
            required: true
        },
        data: {
            type: "TEXT",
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
    }
}
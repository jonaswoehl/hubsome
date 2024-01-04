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
        gender_uuid: {
            type: "VARHCAR(36)",
            required: true
        },
        title: {
            type: "VARCHAR(25)",
            default: null
        },
        first_name: {
            type: "VARCHAR(50)",
            required: true
        },
        last_name: {
            type: "VARCHAR(50)",
            required: true
        },
        email: {
            type: "VARCHAR(255)",
            required: true,
            unqiue: true
        },
        business_uuid: {
            type: "VARHCAR(36)",
            default: null
        },
        division_uuid: {
            type: "VARHCAR(36)"
        },
        email_update: {
            type: "BOOLEAN",
            required: true,
            default: true
        },
        active: {
            type: "BOOLEAN",
            required: true,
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
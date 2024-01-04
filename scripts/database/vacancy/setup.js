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
            type: "VARCHAR(255)",
            required: true
        },
        description: {
            type: "LONGTEXT",
            default: null
        },
        assignment: {
            type: "LONGTEXT",
            default: null
        },
        qualification: {
            type: "LONGTEXT",
            default: null
        },
        benefit: {
            type: "LONGTEXT",
            default: null
        },
        start_at: {
            type: "TIMESTAMP",
            default: null
        },
        end_at: {
            type: "TIMESTAMP",
            default: null
        },
        business_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        division_uuid: {
            type: "VARCHAR(36)",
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
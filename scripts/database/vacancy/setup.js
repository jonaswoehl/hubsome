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
            type: "VARCHAR(36)",
            required: true,
            unique: true
        },
        title: {
            type: "VARCHAR(255)",
            required: true,
            localize: true
        },
        description: {
            type: "LONGTEXT",
            default: null,
            localize: true
        },
        assignment: {
            type: "LONGTEXT",
            default: null,
            localize: true
        },
        qualification: {
            type: "LONGTEXT",
            default: null,
            localize: true
        },
        benefit: {
            type: "LONGTEXT",
            default: null,
            localize: true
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
            default: 0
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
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
        reference_number: {
            type: "VARCHAR(255)",
            default: null
        },
        name: {
            type: "VARCHAR(255)",
            required: true
        },
        alias: {
            type: "VARCHAR(50)",
            default: null
        },
        street: {
            type: "VARCHAR(255)",
            default: null
        },
        street_number: {
            type: "VARCHAR(36)",
            default: null
        },
        postal_code: {
            type: "VARCHAR(36)",
            default: null
        },
        city: {
            type: "VARCHAR(255)",
            default: null
        },
        country_uuid: {
            type: "VARCHAR(255)",
            default: null
        },
        website: {
            type: "VARCHAR(50)",
            default: null
        },
        membership_uuid: {
            type: "VARCHAR(255)",
            default: null
        },
        email_update: {
            type: "BOOLEAN",
            default: false
        },
        active: {
            type: "BOOLEAN",
            default: false
        },
        created_at: {
            type: "TIMESTAMP",
            default: new Date()
        },
        created_by: {
            type: "VARCHAR(36)",
            default: "setup"
        },
        updated_at: {
            type: "DATETIME",
            default: null
        },
        updated_by: {
            type: "VARCHAR(36)",
            default: null
        }
    },
    primary_key: ["id"],
    unique_key: ["uuid", "reference_number"]
}
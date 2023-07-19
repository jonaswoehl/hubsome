export default {
    column: {
        id: {
            type: "VARCHAR(50)",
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
            required: true
        },
        name: {
            type: "VARCHAR(255)",
            required: true
        },
        config: {
            type: "TEXT",
            default: null
        },
        version: {
            type: "BOOLEAN",
            default: false
        },
        active: {
            type: "BOOLEAN",
            default: false
        },
        description: {
            type: "TEXT",
            default: null
        },
        price_cost: {
            type: "DECIMAL(15,2)",
            default: null
        },
        price_sales: {
            type: "DECIMAL(15,2)",
            default: null
        },
        vendor_uuid: {
            type: "VARCHAR(36)",
            default: null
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
    unique_key: ["uuid", "reference_number"],
    check: ["JSON_VALID(config)"]
}
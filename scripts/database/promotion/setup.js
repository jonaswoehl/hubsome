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
        code: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        title: {
            type: "VARCHAR(255)",
            required: true
        },
        description: {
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
        created_at: {
            type: "TIMESTAMP",
            default: new Date()
        },
        published_at: {
            type: "TIMESTAMP",
            default: null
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
    unique_key: ["uuid", "code"]
}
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
            type: "VARHCAR(50)",
            required: true,
            unqiue: true
        },
        name: {
            type: "VARCHAR(255)",
            required: true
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
    unique_key: ["uuid", "code"],
    check: null
}
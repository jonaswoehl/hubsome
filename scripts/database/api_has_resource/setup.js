export default {
    column: {
        id: {
            type: "INT(4)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        api_uuid: {
            type: "VARHCAR(36)",
            required: true
        },
        resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        resource: {
            type: "VARCHAR(50)",
            required: true
        },
        relation: {
            type: "VARCHAR(50)",
            required: false
        }
    },
    primary_key: ["id"]
}
export default {
    column: {
        id: {
            type: "INT(4)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        order_uuid: {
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
        resource_data: {
            type: "TEXT",
            default: null
        }
    }
}
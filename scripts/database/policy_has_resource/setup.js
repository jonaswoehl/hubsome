export default {
    column: {
        id: {
            type: "INT(4)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        policy_uuid: {
            type: "VARHCAR(36)",
            required: true,
            unqiue: true
        },
        resource_uuid: {
            type: "VARHCAR(36)",
            required: true,
            unqiue: true
        },
        resource: {
            type: "VARHCAR(50)",
            required: true,
            unqiue: true
        },
    },
    primary_key: ["id"],
    unique_key: null,
    check: null
}
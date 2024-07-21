export default {
    column: {
        id: {
            type: "INT(4)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        code: {
            type: "VARCHAR(50)",
            required: true
        },
        source_resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        source_resource: {
            type: "VARCHAR(50)",
            required: true
        },
        target_resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        target_resource: {
            type: "VARCHAR(50)",
            required: true
        },
        config: {
            type: "TEXT",
            default: null
        }
    }
}
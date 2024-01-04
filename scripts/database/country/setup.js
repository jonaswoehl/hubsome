export default {
    column: {
        id: {
            type: "TINYINT(2)",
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
        name: {
            type: "VARCHAR(255)",
            required: true,
            unqiue: true
        },
        continent: {
            type: "VARCHAR(50)",
            required: true
        },
        language: {
            type: "VARCHAR(5)",
            required: true
        },
        iso_code: {
            type: "VARCHAR(3)",
            required: true,
            unqiue: true
        },
        currency_uuid: {
            type: "VARHCAR(36)",
            default: null
        }
    }
}
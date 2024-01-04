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
        name: {
            type: "VARCHAR(50)",
            required: true,
            unqiue: true
        },
        iso_code: {
            type: "VARCHAR(3)",
            required: true,
            unique: true
        },
        symbol: {
            type: "VARCHAR(5)",
            required: true
        }
    }
}
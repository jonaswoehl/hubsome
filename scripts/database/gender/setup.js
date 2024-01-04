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
        code: {
            type: "VARCHAR(5)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        salutation_formal: {
            type: "VARCHAR(50)",
            required: true
        },
        salutation_formal: {
            type: "VARCHAR(50)",
            required: true
        }
    }
}
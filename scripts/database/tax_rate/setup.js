import { create } from "../../shared/uuid.js";

class Insert {
    constructor(name, rate) {
        this.uuid = create();
        this.name = name;
        this.rate = rate;
    }
}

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
            type: "VARCHAR(36)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        rate: {
            type: "DECIMAL(2)",
            required: true
        }
    },
    insert: [
        new Insert("Steuerfrei", 0),
        new Insert("Ermäßigt", 7),
        new Insert("Regulär", 19)
    ]
}
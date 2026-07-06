import type { DatabaseTableDefinition, Unit } from "@types";

import shared from "@src/scripts/shared/index.js";

class Insert {
    uuid: Unit["uuid"];
    type: Unit["type"];
    name: Unit["name"];
    symbol: Unit["symbol"];
    created_by: Unit["created_by"];
    constructor(
        type: Unit["type"],
        name: Unit["name"],
        symbol: Unit["symbol"]
    ) {
        this.uuid = shared.uuid.create();
        this.type = type;
        this.name = name;
        this.symbol = symbol;
        this.created_by = "setup";
    }
}

const schema: DatabaseTableDefinition = {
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
        type: {
            type: "VARCHAR(100)",
            required: true,
            localize: true
        },
        name: {
            type: "VARCHAR(100)",
            required: true,
            localize: true
        },
        symbol: {
            type: "VARCHAR(50)",
            required: true,
            localize: true
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        created_by: {
            type: "VARCHAR(36)",
            required: true
        },
        updated_at: {
            type: "DATETIME",
            default: null,
            on_update: "CURRENT_TIMESTAMP"
        },
        updated_by: {
            type: "VARCHAR(36)",
            default: null
        }
    },
    insert: [
        new Insert("Gewicht", "Kilogramm", "kg"),
        new Insert("Menge", "Stück", "St."),
        new Insert("Volumen", "Liter", "l")
    ]
};

export default schema;

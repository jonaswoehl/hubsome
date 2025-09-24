import type { Currency, CurrencyInsert, DatabaseTableDefinition } from "@types";

import { create } from "@src/scripts/shared/uuid.js";

class Insert {
    uuid: Currency["uuid"];
    name: CurrencyInsert["name"];
    iso_code: CurrencyInsert["iso_code"];
    symbol: CurrencyInsert["symbol"];
    constructor(
        name: CurrencyInsert["name"],
        iso_code: CurrencyInsert["iso_code"],
        symbol: CurrencyInsert["symbol"]
    ) {
        this.uuid = create();
        this.name = name;
        this.iso_code = iso_code;
        this.symbol = symbol;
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
        name: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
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
    },
    insert: [
        new Insert("Euro", "eur", "€"),
        new Insert("Dollar (US)", "usd", "$")
    ]
};

export default schema;

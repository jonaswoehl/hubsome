import type {
    Component,
    ComponentInsert,
    ComponentType,
    DatabaseTableDefinition,
    UUID
} from "@types";

import shared from "@src/scripts/shared/index.js";
import { settingComponent, typeValid } from "@src/scripts/database/component/shared.js";

export const uuidSet: Set<UUID> = new Set();

class Insert implements ComponentInsert {
    uuid: string;
    code: ComponentInsert["code"];
    name: string;
    kind: ComponentInsert["kind"];
    type: ComponentInsert["type"];
    created_by: ComponentInsert["created_by"];
    constructor(code: ComponentInsert["code"], name: ComponentInsert["name"], kind: ComponentInsert["kind"]) {
        let type: ComponentType | null = null;
        if (kind === "site") {
            switch (code) {
                case "user":
                case "member":
                case "business":
                    type = "profile";
                    break;
                case "page":
                case "post":
                    type = "content";
                    break;
                case "article":
                case "order":
                case "cart":
                case "promotion":
                case "voucher":
                case "subscription":
                    type = "sales";
                    break;
            }
            if (type && !typeValid.includes(type)) {
                throw `invalid component type ${type}`;
            }
        }
        const uuid = shared.uuid.create();
        uuidSet.add(uuid);
        this.uuid = uuid;
        this.code = code;
        this.name = name;
        this.kind = kind;
        this.type = type;
        this.created_by = "setup";
    }
}

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "SMALLINT(2)",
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
        kind: {
            type: "VARCHAR(50)",
            required: true
        },
        type: {
            type: "VARCHAR(50)"
        },
        code: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(50)",
            required: true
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
        new Insert("dashboard", "Dashboard", "site"),
        //
        new Insert("content", "Content", "group"),
        new Insert("page", "Pages", "site"),
        new Insert("post", "Posts", "site"),
        //
        new Insert("profile", "Profiles", "group"),
        new Insert("user", "Users", "site"),
        new Insert("member", "Members", "site"),
        new Insert("business", "Businesses", "site"),
        //
        new Insert("sales", "Sales", "group"),
        new Insert("article", "Articles", "site"),
        new Insert("order", "Orders", "site"),
        new Insert("cart", "Carts", "site"),
        new Insert("promotion", "Promotions", "site"),
        new Insert("voucher", "Vouchers", "site"),
        new Insert("subscription", "Subscriptions", "site"),
        //
        new Insert("file", "Files", "site"),
        // the functions of the ai in the backend: the assistant, seo, translations and the writing assistant
        new Insert("ai", "AI features", "site"),
        // all settings - the single ones below are for a role that may change only some of them
        new Insert("setting", "Settings", "site"),
        // the entries of the overview of the settings
        ...settingComponent.map(item => new Insert(item.code, item.name, "setting"))
    ]
};

export default schema;

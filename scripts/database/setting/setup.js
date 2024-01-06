import { Init as SettingCoreAccessInit } from "./core/access.js";
import { Init as SettingCoreArticleInit } from "./core/article.js";
import { Init as SettingCoreBrandInit } from "./core/brand.js";
import { Init as SettingCoreImageInit } from "./core/image.js";
import { Init as SettingCoreLanguageInit } from "./core/language.js";
import { Init as SettingCoreLinkInit } from "./core/link.js";
import { Init as SettingCoreLinkageInit } from "./core/linkage.js";
import { Init as SettingCoreRouterInit } from "./core/router.js";
import { Init as SettingCoreSocialInit } from "./core/social.js";
import { Init as SettingCoreStatusInit } from "./core/status.js";
import { Init as SettingCoreTerminologyInit } from "./core/terminology.js";
import { Init as SettingThemeViewInit } from "./theme/view.js";

class Insert {
    constructor(kind, type, data) {
        this.kind = kind;
        this.type = type;
        this.data = JSON.stringify(data);
    }
}

export default {
    column: {
        id: {
            type: "SMALLINT(4)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        kind: {
            type: "VARCHAR(50)",
            required: true
        },
        type: {
            type: "VARCHAR(50)",
            required: true
        },
        data: {
            type: "TEXT",
            default: null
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
        new Insert("core", "access", new SettingCoreAccessInit()),
        new Insert("core", "article", new SettingCoreArticleInit()),
        new Insert("core", "brand", new SettingCoreBrandInit()),
        new Insert("core", "image", new SettingCoreImageInit()),
        new Insert("core", "language", new SettingCoreLanguageInit()),
        new Insert("core", "link", new SettingCoreLinkInit()),
        new Insert("core", "linkage", new SettingCoreLinkageInit()),
        new Insert("core", "router", new SettingCoreRouterInit()),
        new Insert("core", "social", new SettingCoreSocialInit()),
        new Insert("core", "status", new SettingCoreStatusInit()),
        new Insert("core", "terminology", new SettingCoreTerminologyInit()),
        new Insert("theme", "view", new SettingThemeViewInit())
    ]
}
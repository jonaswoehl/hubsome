import type {
    APIConfig,
    AppConfig,
    DatabaseConfig,
    FileConfig,
    PerformanceConfig,
    SigninConfig,
    SSH2Config
} from "./types/index.js";

// load the environment variables from the .env file in the root directory
import * as dotenv from "dotenv";
// quiet: since dotenv 17 every load logs where the variables came from, along with a tip
dotenv.config({ 
    quiet: true 
});
import path from "path";
import * as url from "url";
const __dirname = url.fileURLToPath(new URL(".", import.meta.url));
import * as packageJson from "../../package.json" with { type: "json" };

export const api: APIConfig = {
    rate_limit: {
        default_window: parseInt(
            process.env.API_DEFAULT_WINDOW || (1 * 60 * 1000).toString()
        ),
        default_requests_per_window: parseInt(
            process.env.API_DEFAULT_REQUEST_PER_WINDOW || "20"
        ),
        member_requests_per_window: parseInt(
            process.env.API_MEMBER_REQUEST_PER_WINDOW || "300"
        )
    }
};

export const app: AppConfig = {
    port: {
        http: parseInt(process.env.APP_PORT_HTTP || "3001"),
        https: parseInt(process.env.APP_PORT_HTTPS || "3000")
    },
    url: process.env.APP_URL || "https://localhost",
    name: process.env.APP_NAME || "hubsome",
    version: packageJson.default.version,
    root: __dirname,
    log_level: process.env.LOG_LEVEL as AppConfig["log_level"] || "quiet",
    // the time zone dates are shown in until the browser reported its own
    timezone: process.env.APP_TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone,
    asset: {
        path: "static",
        directory: "assets",
        path_absolute: ""
    },
    runtime: {
        path: "static",
        directory: "runtime",
        alias: "@hubsome",
        path_absolute: ""
    },
    view: {
        path: null,
        directory: "views",
        path_absolute: ""
    },
    file: {
        path: "../../content",
        directory: "files",
        path_absolute: ""
    },
    media: {
        path: "../../content",
        directory: "media",
        path_absolute: ""
    },
    theme: {
        path: "../../content",
        directory: "themes",
        path_absolute: "",
        // the theme (its directory in content/themes) a new instance runs its setup with
        initial: process.env.APP_THEME || null
    },
    backup: {
        path: "../../content",
        directory: "backup",
        path_absolute: ""
    },
    debug: {
        path: "../../content",
        directory: "debug",
        path_absolute: ""
    },
    certificate: {
        path: "../../content",
        directory: "certificates",
        path_absolute: ""
    },
    temporary: {
        path: "../../content",
        directory: "temporary",
        path_absolute: ""
    }
};

(() => {
    for (const item of [
        "asset",
        "runtime",
        "view",
        "file",
        "media",
        "theme",
        "backup",
        "debug",
        "certificate",
        "temporary"
    ] as const) {
        app[item].path_absolute = path.resolve(path.join(
            app.root,
            app[item].path ?? "",
            app[item].directory
        ));
    }
})();

export const database: DatabaseConfig = {
    connection: {
        host: process.env.DATABASE_HOST || "127.0.0.1",
        port: parseInt(process.env.DATABASE_PORT || "5432"),
        name: process.env.DATABASE_NAME || "hubsome",
        user: process.env.DATABASE_USER || "root",
        password: process.env.DATABASE_PASSWORD || ""
    },
    format: {
        character_set: "utf8mb4",
        collation: "utf8mb4_unicode_ci"
    },
    event: {
        retention_days: (() => {
            const days = parseInt(process.env.EVENT_RETENTION_DAYS ?? "", 10);
            return Number.isInteger(days) && days >= 0 ? days : 30;
        })()
    }
};

export const file: FileConfig = {
    media: {
        convert: ["webp", "png"]
    }
};

export const performance: PerformanceConfig = {
    minify:
        process.env.MINIFY === "true" || process.env.NODE_ENV === "production"
};

export const signin: SigninConfig = {
    app: {
        pending_ms: 15 * 60 * 1000,
        code_ms: 2 * 60 * 1000
    },
    device: {
        expires_ms: 10 * 60 * 1000,
        interval_seconds: 5,
        slow_down_seconds: 5,
        user_code: {
            alphabet: "BCDFGHJKLMNPQRSTVWXZ",
            length: 8
        },
        confirm_limit: {
            attempts: 20,
            window_ms: 15 * 60 * 1000
        }
    },
    return_ms: 15 * 60 * 1000,
    two_factor: {
        window: 1,
        challenge_ms: 5 * 60 * 1000,
        challenge_attempts: 5,
        attempt_limit: {
            account: 10,
            window_ms: 15 * 60 * 1000
        },
        recovery_count: 10
    },
    email: {
        attempt_limit: {
            address: 5,
            session: 10,
            window_ms: 15 * 60 * 1000
        },
        code: {
            attempt_limit: {
                address: 10,
                window_ms: 15 * 60 * 1000
            }
        }
    },
    password: {
        length_min: 8,
        attempt_limit: {
            address: 10,
            session: 30,
            window_ms: 15 * 60 * 1000
        }
    },
    rate_limit: {
        window_ms: 15 * 60 * 1000,
        request: 20,
        verify: 60,
        // every 5 seconds for up to 10 minutes is 120 requests of one device
        poll: 400
    }
};

export const ssh2: SSH2Config = {
    server: {
        host: process.env.SSH2_SERVER_HOST || "0.0.0.0",
        user: process.env.SSH2_SERVER_USER || "root",
        password: process.env.SSH2_SERVER_PASSWORD || "default",
        port: parseInt(process.env.SSH2_SERVER_PORT || "2200")
    }
};

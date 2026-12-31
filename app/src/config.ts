import type {
    AiConfig,
    APIConfig,
    AppConfig,
    DatabaseConfig,
    FileConfig,
    BackgroundJobConfig,
    MemberConfig,
    PerformanceConfig,
    SearchConfig,
    SecretConfig,
    SigninConfig,
    TokenConfig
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

export const ai: AiConfig = {
    assistant: {
        tool_call_limit: 15,
        plan_limit: 10,
        result_length: 20_000,
        history_limit: 200
    }
};

export const api: APIConfig = {
    rate_limit: {
        default_window: toNumber(process.env.API_DEFAULT_WINDOW, 1 * 60 * 1000),
        default_requests_per_window: toNumber(process.env.API_DEFAULT_REQUEST_PER_WINDOW, 20),
        member_requests_per_window: toNumber(process.env.API_MEMBER_REQUEST_PER_WINDOW, 300)
    }
};

export const app: AppConfig = {
    port: {
        http: toNumber(process.env.APP_PORT_HTTP, 3001),
        https: toNumber(process.env.APP_PORT_HTTPS, 3000)
    },
    url: process.env.APP_URL || "https://localhost",
    name: process.env.APP_NAME || "hubsome",
    version: packageJson.default.version,
    root: __dirname,
    log_level: process.env.LOG_LEVEL as AppConfig["log_level"] || "quiet",
    timezone: process.env.APP_TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone,
    body_limit: process.env.APP_BODY_LIMIT || "50mb",
    body_limit_signin: "100kb",
    cluster: process.env.APP_CLUSTER === "true",
    hot_reload: process.env.APP_HOT_RELOAD === "true",
    revision_limit: toNumber(process.env.REVISION_LIMIT, 50, 0),
    // the largest message of a websocket, in bytes - a packet or a chunk of a transfer (a hundredth of a file), not
    // the 100 mb the websocket server takes by default
    socket_payload_limit: 32 * 1024 * 1024,
    trust_proxy: ((value = process.env.APP_TRUST_PROXY) => {
        if (!value) {
            return false;
        }
        if (value === "true" || value === "false") {
            return value === "true";
        }
        return /^\d+$/.test(value) ? parseInt(value, 10) : value;
    })(),
    asset: {
        path: "static",
        directory: "assets",
        path_absolute: "",
        /**
         * how many seconds the browser keeps an asset of the backend or the theme without asking again (`ASSET_CACHE`,
         * default a year) - its url carries a hash of its content, so a change is loaded anyway.
         * 0 turns the versions off: every asset is asked for on every page again
         */
        cache: toNumber(process.env.ASSET_CACHE, 365 * 24 * 60 * 60, 0)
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
        path_absolute: "",
        // how long a storage (a target of the backup plan) may not answer before the backup counts as failed, in ms
        storage_timeout: 120_000,
        // what of the answer of a storage is kept, in bytes - an error page is enough with its beginning
        storage_body_limit: 5_000_000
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
    },
    secret: {
        path: "../../content",
        directory: "secret",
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
        "temporary",
        "secret"
    ] as const) {
        app[item].path_absolute = path.resolve(path.join(
            app.root,
            app[item].path ?? "",
            app[item].directory
        ));
    }
})();

export const secret: SecretConfig = {
    active: process.env.APP_SECRET || null,
    previous: (process.env.APP_SECRET_PREVIOUS ?? "").split(",").map(item => item.trim()).filter(Boolean)
};

export const database: DatabaseConfig = {
    connection: {
        host: process.env.DATABASE_HOST || "127.0.0.1",
        port: toNumber(process.env.DATABASE_PORT, 5432),
        name: process.env.DATABASE_NAME || "hubsome",
        user: process.env.DATABASE_USER || "root",
        password: process.env.DATABASE_PASSWORD || "",
        ssl: ((value = process.env.DATABASE_SSL) => {
            switch (value) {
                case "require":
                    return { rejectUnauthorized: false };
                case "verify":
                    return { rejectUnauthorized: true };
                default:
                    return false;
            }
        })(),
        pool_size: toNumber(process.env.DATABASE_POOL_SIZE, 5)
    },
    format: {
        character_set: "utf8mb4",
        collation: "utf8mb4_unicode_ci"
    },
    event: {
        retention_days: toEventRetentionDays(process.env.EVENT_RETENTION_DAYS)
    },
    wait_timeout: toNumber(process.env.DATABASE_WAIT_TIMEOUT, 60)
};

export const file: FileConfig = {
    media: {
        convert: ["webp", "png"],
        import: {
            size_limit: 25_000_000,
            download_timeout_ms: 20_000,
            redirect_limit: 3
        }
    }
};

export const performance: PerformanceConfig = {
    /**
     * minifies the runtime scripts and the stylesheets and scripts of the backend and of a theme that asks for it
     * (`setting.asset.minify` of its config.json) - `MINIFY=true` or `false` decides,
     * without it production minifies
     */
    minify: process.env.MINIFY === "true" || process.env.MINIFY === "false"
        ? process.env.MINIFY === "true"
        : process.env.NODE_ENV === "production",
    session_rebuild_slice_ms: 10
};

export const background_job: BackgroundJobConfig = {
    lease_seconds: 120,
    heartbeat_ms: 15_000,
    poll_ms: 5_000,
    batch_ms: 30_000,
    ai_retry: {
        delay_ms: 15_000,
        attempts: {
            ai_rate_limited: 40,
            ai_unreachable: 8
        }
    }
};

export const member: MemberConfig = {
    export: {
        attempt_limit: {
            count: 5,
            window_ms: 60 * 60 * 1000
        }
    }
};

export const search: SearchConfig = {
    query_max: 200,
    result_limit: 20,
    excerpt_length: 200
};

export const token: TokenConfig = {
    // a token created by `token/create` - a preview or a share of an item. the others (a signin, an api key) take the
    // length of the security settings
    length: 20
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
        length_min: toNumber(process.env.PASSWORD_LENGTH_MIN, 8),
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

/**
 * the days events are kept: 0 keeps them forever, anything else is at least 31 - the budgets of the ai instances are
 * counted from the events of the calendar month, a shorter time would count too little.
 * 31 and not 30: on the 31st of a month, a retention of 30 days already deletes the first hours of the 1st.
 * a shorter one is raised and said so at the start, so the instance still boots with an old configuration
 */
function toEventRetentionDays(value: string | undefined): number {
    // declared here: the configuration above is built before a constant down here would be set
    const eventRetentionDaysMin = 31;
    const days = toNumber(value, eventRetentionDaysMin, 0);
    if (days !== 0 && days < eventRetentionDaysMin) {
        console.warn(`EVENT_RETENTION_DAYS is ${days}, the minimum is ${eventRetentionDaysMin} (or 0 to keep events forever) - ${eventRetentionDaysMin} is used`);
        return eventRetentionDaysMin;
    }
    return days;
}

/** 
 * a whole number of an env variable, at least `min` - the fallback when it is not one 
 */
function toNumber(value: string | undefined, fallback: number, min = 1): number {
    const number = parseInt(value ?? "", 10);
    return Number.isInteger(number) && number >= min ? number : fallback;
}

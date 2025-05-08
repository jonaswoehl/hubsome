// load the environment variables from the .env file in the root directory
import * as dotenv from "dotenv";
dotenv.config();
import path from "path";
import * as url from "url";
const __dirname = url.fileURLToPath(new URL(".", import.meta.url));
import * as packageJson from "./package.json" with { type: "json" };

/** @type {import("@hubsome/types").APIConfig} */
const api = {
    rate_limit: {
        default_window: parseInt(
            process.env.API_DEFAULT_WINDOW || (1 * 60 * 1000).toString()
        ),
        default_requests_per_window: parseInt(
            process.env.API_DEFAULT_REQUEST_PER_WINDOW || "20"
        )
    }
};

/** @type {import("@hubsome/types").AppConfig} */
const app = {
    port: {
        http: parseInt(process.env.APP_PORT_HTTP || "3001"),
        https: parseInt(process.env.APP_PORT_HTTPS || "3000")
    },
    version: packageJson.default.version,
    root: __dirname,
    asset: {
        path: "static",
        directory: "assets"
    },
    runtime: {
        path: "static",
        directory: "runtime",
        alias: "@hubsome"
    },
    view: {
        path: null,
        directory: "views"
    },
    file: {
        path: "content",
        directory: "files"
    },
    media: {
        path: "content",
        directory: "media"
    },
    theme: {
        path: "content",
        directory: "themes"
    },
    backup: {
        path: "content",
        directory: "backup"
    },
    debug: {
        path: "content",
        directory: "debug"
    },
    certificate: {
        path: "content",
        directory: "certificates"
    }
};

(function() {
    for (const item of ["asset", "runtime", "view", "file", "media", "theme", "backup", "debug", "certificate"]) {
        app[item].path_absolute = path.join(app.root, app[item].path ?? "", app[item].directory)
    }
})();

/** @type {import("@hubsome/types").DatabaseConfig} */
const database = {
    connection: {
        host: process.env.DATABASE_HOST || "127.0.0.1",
        port: process.env.DATABASE_PORT || "3306",
        name: process.env.DATABASE_NAME || "hubsome",
        user: process.env.DATABASE_USER || "root",
        password: process.env.DATABASE_PASSWORD || ""
    },
    format: {
        character_set: "utf8mb4",
        collation: "utf8mb4_unicode_ci"
    }
};

/** @type {import("@hubsome/types").FileConfig} */
const file = {
    media: {
        convert: ["webp", "png"]
    }
};

/** @type {import("@hubsome/types").PerformanceConfig}*/
const performance = {
    minify:
        process.env.MINIFY === "true" || process.env.NODE_ENV === "production"
};

/** @type {import("@hubsome/types").SSH2Config} */
const ssh2 = {
    server: {
        host: process.env.SSH2_SERVER_HOST || "0.0.0.0",
        user: process.env.SSH2_SERVER_USER || "root",
        password: process.env.SSH2_SERVER_PASSWORD || "default",
        port: process.env.SSH2_SERVER_PORT || "2200"
    }
};

export { api, app, database, file, performance, ssh2 };

// load the environment variables from the .env file in the root directory
import * as dotenv from "dotenv";
dotenv.config();
import * as url from 'url';
const __dirname = url.fileURLToPath(new URL('.', import.meta.url));
import * as packageJson from "./package.json" assert { type: "json" };

const api = {
    rate_limit: {
        default_window: parseInt(process.env.API_DEFAULT_WINDOW) || 1 * 60 * 1000,
        default_requests_per_window: parseInt(process.env.API_DEFAULT_REQUEST_PER_WINDOW) || 20
    }
}

const app = {
    name: process.env.APP_NAME || packageJson.default.name,
    port: {
        http: process.env.APP_PORT_HTTP || 3001,
        https: process.env.APP_PORT_HTTPS || 3000
    },
    url: process.env.APP_URL,
    version: packageJson.default.version,
    root: __dirname,
    asset: {
        path: "content",
        directory: "assets"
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
    },
    client: {
        path: "content",
        directory: "client",
        alias: "core"
    }
}

const database = {
    connection: {
        host: process.env.DATABASE_HOST || "127.0.0.1",
        port: process.env.DATABASE_PORT || "3306",
        name: process.env.DATABASE_NAME || "core",
        user: process.env.DATABASE_USER || "root",
        password: process.env.DATABASE_PASSWORD || ""
    }
}

const email = {
    connection: {
        server: process.env.SMTP_SERVER || null,
        user: process.env.SMTP_USER || null,
        password: process.env.SMTP_PASSWORD || null,
        port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT) : null
    },
    sender: {
        signin: `${process.env.SMTP_SENDER_NAME} <${process.env.SMTP_SENDER_ADDRESS}>`
    }
}

const file = {
    media: {
        convert: ["webp", "png"]
    }
}

const resource = {
    file: {
        linkable: ["article", "business", "email", "inquiry", "page", "post"]
    }
}

const performance = {
    minify: process.env.MINIFY || process.env.NODE_ENV === "production",
}

const security = {
    token_length: 32,
    session: {
        default_window: process.env.SECURITY_SESSION_DEFAULT_WINDOW ? parseInt(process.env.SECURITY_SESSION_DEFAULT_WINDOW) : 60 * 60 * 1000,
        secret: process.env.SECURITY_SESSION_SECRET || "session_cookie_secret",
        key: process.env.SECURITY_SESSION_KEY || "session"
    },
    signin: {
        token_window: process.env.SECURITY_TOKEN_WINDOW ? parseInt(process.env.SECURITY_TOKEN_WINDOW) : 60 * 60 * 1000,
        token_window_offset: process.env.SECURITY_SIGNIN_TOKEN_WINDOW_OFFSET ? parseInt(process.env.SECURITY_SIGNIN_TOKEN_WINDOW_OFFSET) : null
    }
}

const ssh2 = {
    server: {
        host: process.env.SSH2_SERVER_HOST || "0.0.0.0",
        user: process.env.SSH2_SERVER_USER || "root",
        password: process.env.SSH2_SERVER_PASSWORD || "default",
        port: process.env.SSH2_SERVER_PORT || "2200"
    }
}

export { 
    api, 
    app, 
    database, 
    email, 
    file,
    performance, 
    resource, 
    security, 
    ssh2 
}
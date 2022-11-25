// load the environment variables from the .env file in the root directory
import * as dotenv from "dotenv";
dotenv.config();
import * as url from 'url';
const __dirname = url.fileURLToPath(new URL('.', import.meta.url));
import * as packageJson from "./package.json" assert { type: "json" };

const app = {
  name: process.env.APP_NAME,
  port: process.env.APP_PORT,
  url: process.env.APP_URL,
  version: packageJson.default.version,
  root: __dirname,
  asset: {
    path: "content",
    directory: "assets"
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
  }
}

const database = {
  connection: {
    host: process.env.DATABASE_HOST,
    port: process.env.DATABASE_PORT,
    database: process.env.DATABASE_NAME,
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD
  }
}

const email = {
  connection: {
    server: process.env.SMTP_SERVER,
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD
  },
  sender: {
    signin: `${process.env.SMTP_SENDER_ADDRESS} <${process.env.SMTP_SENDER_NAME}>`
  }
}

const resource = {
  file: {
    linkable: ["article", "business", "email", "inquiry", "page", "post"]
  }
}

const security = {
  token_length: 32,
  token_durability: 60 // minutes
}

const ssh2 = {
  server: {
    host: process.env.SSH2_SERVER_HOST || "0.0.0.0",
    user: process.env.SSH2_SERVER_USER || "root",
    password: process.env.SSH2_SERVER_PASSWORD || "default",
    port: process.env.SSH2_SERVER_PORT || "2200"
  }
}

export {app, database, email, resource, security, ssh2}
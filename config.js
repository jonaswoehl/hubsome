// load the environment variables from the .env file in the root directory
import * as dotenv from "dotenv";
dotenv.config();
import * as url from 'url';
const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

const app = {
  name: process.env.APP_NAME,
  port: process.env.APP_PORT,
  url: process.env.APP_URL,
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

const mail = {
  connection: {
    server: process.env.SMTP_SERVER,
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD
  },
  sender: {
    signin: `${process.env.SMTP_SENDER_NAME} <${process.env.SMTP_SENDER_NAME}>`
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

export {app, database, mail, resource, security}
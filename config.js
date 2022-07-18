import * as url from 'url';
const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

const app = {
  name: "partner.elaskon.de",
  port: process.env.PORT,
  url: "https://partner.elaskon.de",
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
    server: "elaskon.de.cloud7-vm356.de-nserver.de",
    user: "partner@elaskon.de",
    password: "QNiLa*a9w?CsQ1v?p9h1lFsx"
  },
  sender: {
    signin: "ELASKON Partner <partner@elaskon.de>"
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
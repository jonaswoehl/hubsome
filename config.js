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
    host: "localhost",
    port: 3306,
    database: "partner.elaskon.de",
    user: "woehl",
    password: "48ceA&7q"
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

const security = {
  token_length: 32
}

// make the data available for requiring
module.exports = {
  app: app,
  database: database,
  mail: mail,
  security: security
};

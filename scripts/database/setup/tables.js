import * as shared from "../../shared/index.js";

import { Init as SettingCoreArticleInit } from "../setting/core/article.js";
import { Init as SettingCoreBrandInit } from "../setting/core/brand.js";
import { Init as SettingCoreImageInit } from "../setting/core/image.js";
import { Init as SettingCoreLanguageInit } from "../setting/core/language.js";
import { Init as SettingCoreLinkInit } from "../setting/core/link.js";
import { Init as SettingCoreSocialInit } from "../setting/core/social.js";
import { Init as SettingCoreTerminologyInit } from "../setting/core/terminology.js";
import { Init as MemberConfigInit } from "../member/config.js";
import { Init as UserConfiginit } from "../user/config.js";
import { Init as SettingThemeViewInit } from "../setting/theme/view.js";
import { Init as SettingCoreAccessInit } from "../setting/core/access.js";
import { Init as SettingCoreLinkageInit } from "../setting/core/linkage.js";

// uuid setup
const uuidThemeFile = shared.uuid.create();
const uuidRoleAdministrator = shared.uuid.create();
const uuidLanguageDefault = shared.uuid.create();
const uuidUserMain = shared.uuid.create();
const uuidComponentSite = shared.uuid.create();
const uuidComponentSetting = shared.uuid.create();


export default {
  advisor: {
    createQuery: `CREATE TABLE IF NOT EXISTS advisor (
      id SMALLINT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      gender_uuid VARCHAR(36) NOT NULL,
      title VARCHAR(25),
      first_name VARCHAR(50) NOT NULL,
      last_name VARCHAR(50) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      business_uuid VARCHAR(36) NOT NULL,
      division_uuid VARCHAR(36),
      email_update BOOLEAN NOT NULL DEFAULT true,
      active BOOLEAN NOT NULL DEFAULT false,
      config TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, email),
      CHECK (JSON_VALID(config))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS advisor"
  },
  api: {
    createQuery: `CREATE TABLE IF NOT EXISTS api (
      id TINYINT(2) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      token_uuid VARCHAR(36) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      description VARCHAR(255) DEFAULT NULL,
      rate_limit SMALLINT(5) UNSIGNED DEFAULT NULL,
      config TEXT NOT NULL,
      active BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36) DEFAULT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, token_uuid),
      CHECK (JSON_VALID(config))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS api"
  },
  api_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS api_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      api_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS api_has_resource"
  },
  article: {
    createQuery: `CREATE TABLE IF NOT EXISTS article (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      reference_number VARCHAR(255) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      config TEXT,
      version BOOLEAN NOT NULL DEFAULT false,
      active BOOLEAN NOT NULL DEFAULT false,
      description TEXT,
      price_cost DECIMAL(15,2) DEFAULT 0.00,
      price_sales DECIMAL(15,2) DEFAULT 0.00,
      stock MEDIUMINT(10) UNSIGNED DEFAULT 0,
      vendor_uuid VARCHAR(36) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, reference_number),
      CHECK (JSON_VALID(config))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS article"
  },
  article_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS article_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      article_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS article_has_resource"
  },
  business: {
    createQuery: `CREATE TABLE IF NOT EXISTS business (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL UNIQUE,
      alias VARCHAR(50),
      street VARCHAR(255),
      street_number VARCHAR(36),
      postal_code VARCHAR(36),
      city VARCHAR(255),
      country_uuid VARCHAR(255),
      reference_number VARCHAR(255),
      website VARCHAR(50),
      membership_uuid VARCHAR(36),
      email_update BOOLEAN NOT NULL DEFAULT true,
      active BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, name, reference_number)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS business"
  },
  business_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS business_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      business_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS business_has_resource"
  },
  cart: {
    createQuery: `CREATE TABLE IF NOT EXISTS cart (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS cart"
  },
  cart_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS cart_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      cart_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS cart_has_resource"
  },
  chat: {
    createQuery: `CREATE TABLE IF NOT EXISTS chat(
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      resource VARCHAR(50) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      conversation LONGTEXT DEFAULT NULL,
      config TEXT,
      active BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS chat"
  },
  chat_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS chat_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      chat_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS chat_has_resource"
  },
  country: {
    createQuery: `CREATE TABLE IF NOT EXISTS country (
      id TINYINT(2) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL UNIQUE,
      continent VARCHAR(50) NOT NULL,
      language VARCHAR(5) NOT NULL,
      iso_code VARCHAR(3) NOT NULL UNIQUE,
      currency_uuid VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, name, iso_code)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS country",
    defaultInsertQuery: `INSERT INTO country (uuid, name, continent, language, iso_code) VALUES
    ('${uuidLanguageDefault}', 'Deutschland', 'Europa', 'de', 'deu'),
    ('${shared.uuid.create()}', 'Österreich', 'Europa', 'de', 'aut'),
    ('${shared.uuid.create()}', 'Schweiz', 'Europa', 'de', 'che')
    `
  },
  component: {
    createQuery: `CREATE TABLE IF NOT EXISTS component (
      id SMALLINT(2) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      code VARCHAR(50) NOT NULL UNIQUE,
      name VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, code)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS component",
    defaultInsertQuery: `INSERT INTO component (uuid, code, name, created_by) VALUES
      ('${shared.uuid.create()}', 'dashboard', 'Dashboard', 'setup'),
      ('` + uuidComponentSite + `', 'site', 'Seiten', 'setup'),
      ('${shared.uuid.create()}', 'profile', 'Profile', 'setup'),
      ('${shared.uuid.create()}', 'email', 'E-Mail', 'setup'),
      ('${shared.uuid.create()}', 'inquiry', 'Anfragen', 'setup'),
      ('${shared.uuid.create()}', 'file', 'Dateien', 'setup'),
      ('` + uuidComponentSetting + `', 'setting', 'Einstellungen', 'setup')
    `
  },
  cookie: {
    createQuery: `CREATE TABLE IF NOT EXISTS cookie (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      code VARCHAR(255) NOT NULL UNIQUE,
      type VARCHAR(50) NOT NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      business_uuid VARCHAR(36),
      necessary BOOLEAN DEFAULT FALSE,
      active BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS cookie"
  },
  currency: {
    createQuery: `CREATE TABLE IF NOT EXISTS currency (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      name VARCHAR(50) NOT NULL UNIQUE,
      iso_code VARCHAR(3) NOT NULL UNIQUE,
      symbol VARCHAR(5) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, name, iso_code)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS currency",
    defaultInsertQuery: `INSERT INTO currency (uuid, name, iso_code, symbol) VALUES
    ('${shared.uuid.create()}', 'Euro', 'eur', '€'),
    ('${shared.uuid.create()}', 'Dollar (US)', 'usd', '$')
    `
  },
  division: {
    createQuery: `CREATE TABLE IF NOT EXISTS division (
      id SMALLINT(2) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      code VARCHAR(50) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, code, name)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS division"
  },
  email: {
    createQuery: `CREATE TABLE IF NOT EXISTS email (
      id SMALLINT(2) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      mailbox_uuid VARCHAR(36),
      subject VARCHAR(50) NOT NULL UNIQUE,
      html LONGTEXT,
      css LONGTEXT,
      text LONGTEXT,
      status VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      sent_at DATETIME,
      sent_by VARCHAR(36) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS email"
  },
  email_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS email_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      email_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS email_has_resource"
  },
  extension: {
    createQuery: `CREATE TABLE IF NOT EXISTS extension (
      id SMALLINT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      code VARCHAR(50) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      version VARCHAR(50) NOT NULL,
      author VARCHAR(50),
      data LONGTEXT,
      active BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, code)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS extension"
  },
  field: {
    createQuery: `CREATE TABLE IF NOT EXISTS field (  
      id SMALLINT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      resource VARCHAR(50) NOT NULL,
      code VARCHAR(250) NOT NULL,
      type VARCHAR(250) NOT NULL,
      name VARCHAR(250) NOT NULL,
      prefix VARCHAR(250) DEFAULT NULL,
      suffix VARCHAR(250) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid)
  )
  `,
  dropQuery: "DROP TABLE IF EXISTS field"
  },
  file: {
    createQuery: `CREATE TABLE IF NOT EXISTS file (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      display_name VARCHAR(255),
      description VARCHAR(255),
      kind VARCHAR(50) NOT NULL,
      type VARCHAR(50) NOT NULL,
      path VARCHAR(255) NOT NULL,
      extension VARCHAR(36),
      size BIGINT UNSIGNED DEFAULT NULL,
      version VARCHAR(50) DEFAULT NULL,
      config TEXT,
      active BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      CHECK (JSON_VALID(config))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS file",
    defaultInsertQuery: `INSERT INTO file (uuid, name, kind, type, path, size, active, created_by) VALUES 
      ('${uuidThemeFile}', 'default-theme', 'theme', 'directory', '/', '0', '1', 'setup')
    `
  },
  file_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS file_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      file_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS file_has_resource"
  },
  gender: {
    createQuery: `CREATE TABLE IF NOT EXISTS gender (
      id TINYINT(2) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      name VARCHAR(50) NOT NULL UNIQUE,
      salutation_formal VARCHAR(50) NOT NULL,
      salutation_informal VARCHAR(50) NOT NULL,
      code VARCHAR(5) NOT NULL UNIQUE,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, name, code)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS gender",
    defaultInsertQuery: `INSERT INTO gender (uuid, name, salutation_formal, salutation_informal, code) VALUES
      ('${shared.uuid.create()}', 'Männlich', 'Sehr geehrter Herr', 'Hallo Herr', 'm'),
      ('${shared.uuid.create()}', 'Weiblich', 'Sehr geeherte Frau', 'Hallo Frau', 'f'),
      ('${shared.uuid.create()}', 'Divers', 'Sehr geehrte/r', 'Hallo', 'd')
    `
  },
  event: {
    createQuery: `CREATE TABLE IF NOT EXISTS event (
      id BIGINT(10) UNSIGNED AUTO_INCREMENT,
      resource VARCHAR(50) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      event VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS event"
  },
  guest: {
    createQuery: `CREATE TABLE IF NOT EXISTS guest (
      id INT(8) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL,
      gender_uuid VARCHAR(36) DEFAULT NULL,
      first_name VARCHAR(50) DEFAULT NULL,
      last_name VARCHAR(50) DEFAULT NULL,
      email VARCHAR(255) DEFAULT NULL,
      config TEXT DEFAULT NULL,
      session_id VARCHAR(50) NOT NULL UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, session_id),
      CHECK (JSON_VALID(config))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS guest"
  },
  inquiry: {
    createQuery: `CREATE TABLE IF NOT EXISTS inquiry (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      title TEXT,
      conversation LONGTEXT,
      config TEXT,
      status VARCHAR(50) NOT NULL,
      created_at TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid),
      CHECK (JSON_VALID(conversation) AND JSON_VALID(config))
    )`,
    dropQuery: `DROP TABLE IF EXISTS inquiry`
  },
  inquiry_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS inquiry_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      inquiry_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )`,
    dropQuery: `DROP TABLE IF EXISTS inquiry_has_resource`
  },
  locale: {
    createQuery: `CREATE TABLE IF NOT EXISTS locale (
      id BIGINT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      resource VARCHAR(50) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource_property VARCHAR(50) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS locale"
  },
  mailbox: {
    createQuery: `CREATE TABLE IF NOT EXISTS mailbox (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      title VARCHAR(50) NOT NULL,
      description VARCHAR(100),
      name VARCHAR(50) NOT NULL,
      address VARCHAR(50) NOT NULL,
      server VARCHAR(50) NOT NULL,
      user VARCHAR(50) NOT NULL,
      password VARCHAR(200) NOT NULL,
      \`default\` BOOLEAN NOT NULL DEFAULT false,
      active BOOLEAN NOT NULL DEFAULT false,
      config TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid),
      CHECK (JSON_VALID(config))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS mailbox"
  },
  member: {
    createQuery: `CREATE TABLE IF NOT EXISTS member (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      business_uuid VARCHAR(36),
      gender_uuid VARCHAR(36),
      first_name VARCHAR(50) NOT NULL,
      last_name VARCHAR(50) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      active BOOLEAN NOT NULL DEFAULT false,
      config TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, email),
      CHECK (JSON_VALID(config))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS member",
    defaultInsertQuery: `INSERT INTO member (uuid, first_name, last_name, email, active, config, created_by) VALUES
      ('${shared.uuid.create()}', 'Jonas', 'Wöhl', 'jonas.woehl@elaskon.de', true, '` + JSON.stringify(new MemberConfigInit()) + `', 'setup'),
      ('${shared.uuid.create()}', 'Jonas', 'Wöhl', 'jonas.woehl@me.com', true, '` + JSON.stringify(new MemberConfigInit()) + `', 'setup')
    `
  },
  membership: {
    createQuery: `CREATE TABLE IF NOT EXISTS membership (
      id SMALLINT(2) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      name VARCHAR(50) NOT NULL UNIQUE,
      description_external VARCHAR(255),
      description_internal VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, name)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS membership"
  },
  message: {
    createQuery: `CREATE TABLE IF NOT EXISTS message (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      html TEXT NOT NULL,
      sent BOOLEAN NOT NULL DEFAULT false,
      seen BOOLEAN NOT NULL DEFAULT false,
      seen_at DATETIME,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS message"
  },
  message_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS message_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      message_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS message_has_resource"
  },
  navigation: {
    createQuery: `CREATE TABLE IF NOT EXISTS navigation (
      id SMALLINT(2) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      type VARCHAR(50) NOT NULL,
      code VARCHAR(50) NOT NULL UNIQUE,
      name VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, code)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS navigation"
  },
  navigation_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS navigation_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      navigation_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS navigation_has_resource"
  },
  order: {
    createQuery: `CREATE TABLE IF NOT EXISTS \`order\` (
      id BIGINT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      reference_number VARCHAR(255) NOT NULL UNIQUE,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      shipment_street VARCHAR(255) DEFAULT NULL,
      shipment_sreet_number VARCHAR(50) DEFAULT NULL,
      shipment_city VARCHAR(255) DEFAULT NULL,
      shipment_postal_code VARCHAR(50) DEFAULT NULL,
      shipment_country_uuid VARCHAR(36) DEFAULT NULL,
      invoice_street VARCHAR(255) DEFAULT NULL,
      invoice_sreet_number VARCHAR(50) DEFAULT NULL,
      invoice_city VARCHAR(255) DEFAULT NULL,
      invoice_postal_code VARCHAR(50) DEFAULT NULL,
      invoice_country_uuid VARCHAR(36) DEFAULT NULL,
      drop_shipping BOOLEAN NOT NULL DEFAULT false,
      status VARCHAR(50) NOT NULL,
      source VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, reference_number)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS `order`"
  },
  order_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS order_has_resource (
      id BIGINT(4) UNSIGNED AUTO_INCREMENT,
      order_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARcHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      resource_data TEXT,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS order_has_resource"
  },
  page: {
    createQuery: `CREATE TABLE IF NOT EXISTS page (
      id SMALLINT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      slug VARCHAR(50) NOT NULL UNIQUE,
      title TEXT,
      description TEXT,
      html LONGTEXT,
      css LONGTEXT,
      js LONGTEXT,
      audience TEXT,
      published BOOLEAN NOT NULL DEFAULT true,
      restricted BOOLEAN NOT NULL DEFAULT false,
      \`default\` BOOLEAN NOT NULL DEFAULT false,
      config TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      published_at TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, slug),
      CHECK (JSON_VALID(config) AND JSON_VALID(audience))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS page",
    defaultInsertQuery: `INSERT INTO page (uuid, slug, title, \`default\`, created_by) VALUES 
      ('${shared.uuid.create()}', 'index', 'Start', '1', 'setup'),
      ('${shared.uuid.create()}', 'signin', 'Anmelden', '1', 'setup'),
      ('${shared.uuid.create()}', 'share', 'Freigabe', '1', 'setup'),
      ('${shared.uuid.create()}', 'status', 'Status', '1', 'setup')
    `
  },
  page_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS page_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      page_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      relation VARCHAR(50) DEFAULT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS page_has_resource"
  },
  post: {
    createQuery: `CREATE TABLE IF NOT EXISTS post (
      id SMALLINT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      slug VARCHAR(50) NOT NULL UNIQUE,
      title TEXT,
      html LONGTEXT,
      css LONGTEXT,
      js LONGTEXT,
      excerpt TEXT,
      active BOOLEAN NOT NULL DEFAULT false,
      featured BOOLEAN NOT NULL DEFAULT false,
      config TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      published_at TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, slug),
      CHECK (JSON_VALID(config))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS post"
  },
  post_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS post_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      post_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      relation VARCHAR(50) DEFAULT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS post_has_resource"
  },
  project: {
    createQuery: `CREATE TABLE IF NOT EXISTS project (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      title VARCHAR(255) NOT NULL,
      description LONGTEXT,
      start_at TIMESTAMP,
      end_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY(uuid)
    )
    `,
    dropQuery: `DROP TABLE IF EXISTS project`
  },
  project_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS project_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      post_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      relation VARCHAR(50) DEFAULT NULL,
      PRIMARY KEY (id)
    )`,
    dropQuery: `DROP TABLE IF EXISTS project_has_resource`
  },
  promotion: {
    createQuery: `CREATE TABLE IF NOT EXISTS promotion (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL,
      code VARCHAR(255) NOT NULL UNIQUE,
      title VARCHAR(255) NOT NULL,
      description LONGTEXT,
      start_at TIMESTAMP,
      end_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      published_at TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, code)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS promotion"
  },
  promotion_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS promotion_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      promotion_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS promotion_has_resource"
  },
  role: {
    createQuery: `CREATE TABLE IF NOT EXISTS role (
      id TINYINT(2) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      code VARCHAR(50) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL UNIQUE,
      description VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, code, name)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS role",
    defaultInsertQuery: `INSERT INTO role (uuid, code, name, created_by) VALUES
      ('` + uuidRoleAdministrator + `', 'admin', 'Administrator', 'setup')
    `
  },
  role_has_resource: {
      createQuery: `CREATE TABLE IF NOT EXISTS role_has_resource (
        id INT(4) UNSIGNED AUTO_INCREMENT,
        role_uuid VARCHAR(36) NOT NULL,
        resource_uuid VARCHAR(36) NOT NULL,
        resource VARCHAR(50) NOT NULL,
        PRIMARY KEY (id)
      )
      `,
      dropQuery: "DROP TABLE IF EXISTS role_has_resource",
      defaultInsertQuery: `INSERT INTO role_has_resource (role_uuid, resource_uuid, resource) VALUES
        ('` + uuidRoleAdministrator + `', '` + uuidComponentSetting + `', 'component')
      `
  },
  script: {
    createQuery: `CREATE TABLE IF NOT EXISTS script (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      js TEXT,
      active BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS script"
  },
  script_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS script_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      script_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS script_has_resource"
  },
  section: {
    createQuery: `CREATE TABLE IF NOT EXISTS section (
      id SMALLINT(2) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      title VARCHAR(255),
      subdivided BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS session"
  },
  section_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS section_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      section_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS section_has_resource"
  },
  session: {
    createQuery: `CREATE TABLE IF NOT EXISTS session (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      session_id VARCHAR(255) NOT NULL UNIQUE,
      data TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      expires_at INT(11) UNSIGNED,
      updated_at TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY (session_id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS session"
  },
  setting: {
    createQuery: `CREATE TABLE IF NOT EXISTS setting (
      id SMALLINT(4) UNSIGNED AUTO_INCREMENT,
      kind VARCHAR(50) NOT NULL,
      type VARCHAR(50) NOT NULL,
      data TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS setting",
    defaultInsertQuery: `INSERT INTO setting (kind, type, data, created_by) VALUES
      ('core', 'access', '${JSON.stringify(new SettingCoreAccessInit())}', 'setup'),
      ('core', 'article', '${JSON.stringify(new SettingCoreArticleInit())}', 'setup'),
      ('core', 'brand', '${JSON.stringify(new SettingCoreBrandInit())}', 'setup'),
      ('core', 'image', '${JSON.stringify(new SettingCoreImageInit())}', 'setup'),
      ('core', 'language', '${JSON.stringify(new SettingCoreLanguageInit(uuidLanguageDefault))}', 'setup'),
      ('core', 'link', '${JSON.stringify(new SettingCoreLinkInit())}', 'setup'),
      ('core', 'linkage', '${JSON.stringify(new SettingCoreLinkageInit())}', 'setup'),
      ('core', 'social', '${JSON.stringify(new SettingCoreSocialInit())}', 'setup'),
      ('core', 'terminology', '${JSON.stringify(new SettingCoreTerminologyInit())}', 'setup'),
      ('theme', 'view', '${JSON.stringify(new SettingThemeViewInit())}', 'setup')
    `
  },
  share: {
    createQuery: `CREATE TABLE IF NOT EXISTS share (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      name VARCHAR(50) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      message TEXT,
      token_uuid VARCHAR(255) NOT NULL UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      expires_at DATETIME,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, token_uuid)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS share"
  },
  survey: {
    createQuery: `CREATE TABLE IF NOT EXISTS survey (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      member_uuid VARCHAR(36) NOT NULL,
      text TEXT NOT NULL,
      history TEXT,
      email_update BOOLEAN NOT NULL DEFAULT true,
      status VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS survey"
  },
  tag: {
    createQuery: `CREATE TABLE IF NOT EXISTS tag (
      id SMALLINT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      name VARCHAR(50) NOT NULL,
      slug VARCHAR(50) NOT NULL,
      description VARCHAR(255),
      internal BOOLEAN NOT NULL DEFAULT false,
      active BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, name, slug)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS tag"
  },
  theme: {
    createQuery: `CREATE TABLE IF NOT EXISTS theme (
      id TINYINT(2) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      file_uuid VARCHAR(36) NOT NULL UNIQUE,
      name VARCHAR(50) NOT NULL,
      version VARCHAR(50) NOT NULL,
      description VARCHAR(255),
      author VARCHAR(50) NOT NULL,
      license VARCHAR(50) NOT NULL,
      config TEXT,
      active BOOLEAN NOT NULL DEFAULT false,
      \`default\` BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, name),
      CHECK (JSON_VALID(config))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS theme",
    defaultInsertQuery: `INSERT INTO theme (uuid, file_uuid, name, version, description, author, license, config, active, \`default\`, created_by) VALUES
      ('${shared.uuid.create()}', '${uuidThemeFile}', 'Default theme', '0.0.1', 'description', 'Jonas Woehl', 'MIT', '${JSON.stringify({})}', '1', '1', 'setup')
    `
  },
  token: {
    createQuery: `CREATE TABLE IF NOT EXISTS token (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      resource VARCHAR(50) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      token VARCHAR(255) NOT NULL UNIQUE,
      config TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME,
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, resource_uuid, token),
      CHECK (JSON_VALID(config))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS token"
  },
  user: {
    createQuery: `CREATE TABLE IF NOT EXISTS user (
      id SMALLINT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      gender_uuid VARCHAR(36),
      first_name VARCHAR(50) NOT NULL,
      last_name VARCHAR(50) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      business_uuid VARCHAR(36),
      role_uuid VARCHAR(36) NOT NULL,
      email_update BOOLEAN NOT NULL DEFAULT true,
      active BOOLEAN NOT NULL DEFAULT false,
      config TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, email),
      CHECK (JSON_VALID(config))
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS user",
    defaultInsertQuery: `INSERT INTO user (uuid, first_name, last_name, email, role_uuid, email_update, active, config, created_by) VALUES
      ('${shared.uuid.create()}', 'Jonas', 'Wöhl', 'jonas.woehl@elaskon.de', '` + uuidRoleAdministrator + `', true, true, '` + JSON.stringify(new UserConfiginit()) + `', 'setup'),
      ('${shared.uuid.create()}', 'Jonas', 'Wöhl', 'jonas.woehl@me.com', '` + uuidRoleAdministrator + `', true, true, '` + JSON.stringify(new UserConfiginit()) + `', 'setup')
    `
  },
  vacancy: {
    createQuery: `CREATE TABLE IF NOT EXISTS vacancy (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      title VARCHAR(255) NOT NULL,
      description LONGTEXT,
      assignment LONGTEXT,
      qualification LONGTEXT,
      benefit LONGTEXT,
      start_at TIMESTAMP,
      end_at TIMESTAMP,
      business_uuid VARCHAR(36),
      division_uuid VARCHAR(36),
      active BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY(uuid)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS vacancy"
  },
  vacancy_has_resource: {
    createQuery: `CREATE TABLE IF NOT EXISTS vacancy_has_resource (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      vacancy_uuid VARCHAR(36) NOT NULL,
      resource_uuid VARCHAR(36) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      PRIMARY KEY (id)
    )
    `,
    dropQuery: "DROP TABLE IF EXISTS vacancy_has_resource"
  },
  voucher: {
    createQuery: `CREATE TABLE IF NOT EXISTS voucher (
      id INT(4) UNSIGNED AUTO_INCREMENT,
      uuid VARCHAR(36) NOT NULL UNIQUE,
      code VARCHAR(50) NOT NULL UNIQUE,
      type VARCHAR(50) NOT NULL,
      value DECIMAL(2) NOT NULL,
      description TEXT,
      active BOOLEAN NOT NULL DEFAULT false,
      config TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_by VARCHAR(36) NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      updated_by VARCHAR(36),
      PRIMARY KEY (id),
      UNIQUE KEY (uuid, code),
      CHECK (JSON_VALID(config))
    )`,
    dropQuery: "DROP TABLE IF EXISTS voucher"
  }
}

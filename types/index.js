/**
 * sets up a function to directly call api routes
 * @callback APIArguments
 * @param {string} root
 * @param {object} query
 * @param {HTTPMethod} method
 * @returns {function}
 */

/**
 * get the resource and resource uuid of the session issuer of the target defined when constructing the context
 * @callback SessionGetIssuer
 * @returns {object}
 */

/**
 * gets the config object of the session issuer of the target defined when constructing the context
 * @callback SessionGetIssuerConfig
 * @returns {Promise<object>}
 */

/**
 * sets the config object of the session issuer of the target defined when constructing the context
 * @callback SessionSetIssuerConfig
 * @param {object} config
 * @returns {Promise<void>}
 */

/**
 * resets the config object of the session issuer of the target defined when constructing the context
 * @callback SessionResetIssuerConfig
 * @returns {Promise<void>}
 */

/**
 * sets the locale of the session
 * @callback SessionSetLocale
 * @param {string} locale
 */

/**
 * 
 * @callback SessionSetValue
 * @param {string} key
 * @param {?any} value
 */


/**
 * updates a html segment either by query selector or the root element defined in the theme config.json
 * @callback ClientRefresh
 * @param {string} [querySelector]
 * @returns {Promise<void>}
 */

/**
 * triggers a page reload on the client side
 * @callback ClientReload
 */

/**
 * redirects the client to another site inside the app
 * @callback ClientRedirect
 * @param {Slug} slug
 */

/**
 * triggers a file download for the client
 * @callback ClientDownload
 * @param {Buffer} buffer
 * @param {string} fileName
 */

/**
 * executes any function on the client side
 * @callback ClientExecute
 * @param {string} method
 * @param {...any} parameters
 */

/**
 * sets the focus on an input element on the client side
 * @callback ClientSetFocus
 * @param {string} querySelector
 * @param {boolean} focusState
 */

/**
 * set a url query parameter
 * @callback ClientSetParam
 * @param {string} key
 * @param {string | number | boolean | null} value
 */

/**
 * clears all paramters set on the client side
 * @callback ClientClearParams
 */

/**
 * deletes one parameter on the client side
 * @callback ClientDeleteParam
 * @param {string} key
 */

/**
 * sets the value of an input element on the client side
 * @callback ClientSetValue
 * @param {string} querySelector
 * @param {string | number | boolean | null} value
 */

/**
 * adds a css class to an html element
 * @callback ClientAddClass
 * @param {string} querySelector
 * @param {string} className
 */

/**
 * removes a css class from an html element
 * @callback ClientRemoveClass
 * @param {string} querySelector
 * @param {string} className
 */

/**
 * adds a data attribute to an html element
 * @callback ClientAddDataAttribute
 * @param {string} querySelector
 * @param {string} attributeName
 * @param {string | number | boolean | null} attributeValue
 */

/**
 * gets a permanently set session value
 * @callback GetValue
 * @param {string} namespace
 * @returns {any}
 */

/**
 * permanently sets a session value
 * @callback SetValue
 * @param {string} namespace
 * @param {?any} value 
 */

/**
 * sets a session value that lasts until the next session refresh, e.g. following a page reload
 * @callback SetTempValue
 * @param {string} namespace
 * @param {?any} value 
 */

/**
 * gets a session value that lasts until the next session refresh, e.g. following a page reload
 * @callback GetTempValue
 * @param {string} namespace
 */

/**
 * clears a temporarily set session value
 * @callback ClearTempValue
 * @param {string} namespace
 */

/**
 * @callback SocketEmit
 * @param {string} route
 * @param {object} data
 */

/**
 * @callback StoreGet
 */

/**
 * @callback StoreUpdate
 * @param {any} data
 */


/**
 * a text
 * @callback ListenerBackend
 * @param {object | object[]} target
 * @param {object | null} options
 * @param {Context} utility
 */

/**
 * 
 * @callback ListenerFrontend
 * @param {object | object[]} target
 * @param {object | null} options
 * @param {object} context
 * @param {Context} utility
 */

/**
 * 
 * @callback ExtensionArguments
 * @param {object | null} options
 * @param {object} context
 * @param {Context} utility
 */

/**
 * 
 * @typedef {import("handlebars").HelperOptions} HelperOptions
 * @property {string} options
 */



/**
 * @typedef {object} ThemeConfig
 */

/**
 * @typedef {object} APIConfig
 * @property {object} rate_limit
 * @property {number} rate_limit.default_window
 * @property {number} rate_limit.default_requests_per_window
 */

/**
 * @typedef {object} AppConfig
 * @property {object} port
 * @property {number} port.http
 * @property {number} port.https
 * @property {string} version
 * @property {string} root
 * @property {object} asset
 * @property {string} asset.path
 * @property {string} asset.directory
 * @property {object} runtime
 * @property {string} runtime.path
 * @property {string} runtime.directory
 * @property {string} runtime.alias
 * @property {object} view
 * @property {string | null} view.path
 * @property {string} view.directory
 * @property {object} file
 * @property {string} file.path
 * @property {string} file.directory
 * @property {object} media
 * @property {string} media.path
 * @property {string} media.directory
 * @property {object} theme
 * @property {string} theme.path
 * @property {string} theme.directory
 * @property {object} backup
 * @property {string} backup.path
 * @property {string} backup.directory
 * @property {object} debug
 * @property {string} debug.path
 * @property {string} debug.directory
 * @property {object} certificate
 * @property {string} certificate.path
 * @property {string} certificate.directory
 */

/**
 * @typedef {object} DatabaseConfig
 * @property {object} connection
 * @property {string} connection.host
 * @property {string} connection.port
 * @property {string} connection.name
 * @property {string} connection.user
 * @property {string} connection.password
 */

/**
 * @typedef {"webp" | "png" | "jpg"} MediaFormatValid
 */

/**
 * @typedef {object} FileConfig
 * @property {object} media
 * @property {MediaFormatValid[]} media.convert
 */

/**
 * @typedef {object} PerformanceConfig
 * @property {boolean} minify
 */

/**
 * @typedef {object} SSH2Config
 * @property {object} server
 * @property {string} server.host
 * @property {string} server.user
 * @property {string} server.password
 * @property {string} server.port
 */

/**
 * @typedef {object} CoreConfig
 * @property {APIConfig} api
 */

/**
 * @typedef {object} ContextShared
 * @property {API} api
 * @property {object} core
 * @property {object} database
 * @property {function} database.initialize
 * @property {object} email
 * @property {function} email.send
 * @property {import("../scripts/core/engine/index.js").Engine} engine
 * @property {object} locale
 * @property {function} locale.localize
 * @property {function} locale.isSupported
 * @property {import("../scripts/hook/index.js")["default"]} hook
 * @property {object | null} session
 * @property {SessionId} [session.id]
 * @property {SessionGetIssuer} [session.getIssuer]
 * @property {SessionGetIssuerConfig} [session.getIssuerConfig]
 * @property {SessionSetIssuerConfig} [session.setIssuerConfig]
 * @property {SessionResetIssuerConfig} [session.resetIssuerConfig]
 * @property {SessionSetLocale} [session.setLocale]
 * @property {SessionSetValue} [session.setValue]
 */

/**
 * @typedef {object} ContextListener
 * @property {object} client
 * @property {ClientRefresh} client.refresh
 * @property {ClientReload} client.reload
 * @property {ClientRedirect} client.redirect
 * @property {ClientDownload} client.download
 * @property {ClientExecute} client.execute
 * @property {ClientSetFocus} client.setFocus
 * @property {ClientSetValue} client.setValue
 * @property {ClientSetParam} client.setParam
 * @property {ClientClearParams} client.clearParams
 * @property {ClientDeleteParam} client.deleteParam
 * @property {ClientAddClass} client.addClass
 * @property {ClientRemoveClass} client.removeClass
 * @property {ClientAddDataAttribute} client.addDataAttribute
 * @property {SessionId} client.session_id
 * @property {object} client.socket
 * @property {object} extension
 * @property {GetValue} getValue
 * @property {SetValue} setValue
 * @property {GetTempValue} getTempValue
 * @property {SetTempValue} setTempValue
 * @property {ClearTempValue} clearTempValue
 */

/**
 * @typedef {object} ContextExtension
 * @property {Extension} extension
 * @property {SocketClient} socket
 * @property {object} store
 * @property {StoreGet} store.get
 * @property {StoreUpdate} store.update
 */

/**
 * useful utility functions and static properties
 * @protected
 * @typedef {ContextShared & ContextListener & ContextExtension} Context
 */

/**
 * @typedef {object} ContextSession
 * @property {SessionData} session
 */

/**
 * @typedef {import("../scripts/core/server/websocket.js").Server} SocketServer
 */

/**
 * @typedef {SocketServer["SocketClient"]["prototype"]} SocketClient
 */

/**
 * @typedef {string} ResourceUUID a slug
 */

/**
 * @typedef {number} ID a slug
 */

/**
 * @typedef {string} Slug a slug
 */

/**
 * @typedef {string} UUID asdasd
 */

/**
 * @typedef {string} ResourceIdentifier
 */

/**
 * @typedef {"avatar" | "banner" | "custom" | "favicon" | string} MediaType
 */

/**
 * @typedef {string} SessionId
 */


/**
 * @typedef {string} ClientUUID
 */

/**
 * @typedef {"frontend" | "backend" | "api"} Environment
 */

/**
 * @typedef {"get" | "post" | "put"} HTTPMethod
 */

/**
 * @typedef {"input" | "click" | "hover" | "mouseover" | "mousein" | "mouseout" | "intersect" | "dragenter" | "drop" | "submit" | "load" | "init" | "mutation"} ListenerEvent
 */


/**
 * @typedef {object} ArticleRaw
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string|number} reference_number
 * @property {string} name
 * @property {Slug} slug
 * @property {ResourceUUID} page_uuid
 * @property {boolean} version
 * @property {boolean} active
 * @property {string} description
 * @property {number} price_cost
 * @property {number} price_sales
 * @property {number} stock
 * @property {ResourceUUID} currency_uuid
 * @property {ResourceUUID} unit_uuid
 * @property {ResourceUUID} tax_rate_uuid
 * @property {ResourceUUID} vendor_uuid
 * @property {string} created_at
 * @property {ResourceUUID} created_by
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 */

/**
 * @typedef {object} Article
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string|number} reference_number
 * @property {string} name
 * @property {Slug} slug
 * @property {ResourceUUID} page_uuid
 * @property {boolean} version
 * @property {boolean} active
 * @property {string} description
 * @property {number} price_cost
 * @property {number} price_sales
 * @property {number} stock
 * @property {ResourceUUID} currency_uuid
 * @property {ResourceUUID} unit_uuid
 * @property {ResourceUUID} tax_rate_uuid
 * @property {ResourceUUID} vendor_uuid
 * @property {object} parent
 * @property {array} child
 * @property {object} vendor
 * @property {object} currency
 * @property {object} unit
 * @property {object} tax_rate
 * @property {string} created_at
 * @property {ResourceUUID} created_by
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {array} [field]
 * @property {ResourceIdentifier} _resource
 * 
 */

/**
 * @typedef {object} Business
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string|number} reference_number
 * @property {string} name
 * @property {string} alias
 * @property {Slug} slug
 * @property {ResourceUUID} page_uuid
 * @property {string} street
 * @property {string} street_number
 * @property {string} postal_code
 * @property {string} city
 * @property {ResourceUUID} country_uuid
 * @property {string} website
 * @property {boolean} active
 * @property {object} [country]
 * @property {array} [order]
 * @property {array} [api]
 * @property {string} created_at
 * @property {ResourceUUID} created_by
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {array} [field]
 * @property {ResourceIdentifier} _resource
 */

/**
 * @typedef {object} File
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} name
 * @property {string} [display_name]
 * @property {string} [description]
 * @property {"file" | "media" | "theme" | "backup"} kind
 * @property {"file" | "directory"} type
 * @property {string} path
 * @property {string} [extension]
 * @property {number} [size]
 * @property {object} [config]
 * @property {boolean} active
 * @property {string} created_at
 * @property {ResourceUUID} created_by
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {array} [field]
 * @property {ResourceIdentifier} _resource
 */

/**
 * @typedef {object} FileMedia
 * @property {UUID} uuid
 * @property {MediaType} type 
 * @property {string} [name]
 * @property {string} [path]
 * @property {string} extension
 * @property {object} [stat]
 * @property {boolean | "original" | "version"} [resize]
 * @property {ResourceIdentifier} [resource]
 * @property {ResourceUUID} [resource_uuid]
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 */

/**
 * @typedef {object} Page
 */

/**
 * @typedef {object} Post
 */

/**
 * @typedef {Page | Post} Site
 */

/**
 * @typedef {object} Mailbox
 */

/**
 * @typedef {object} Token
 */

/**
 * @typedef {object} MemberTemplate
 */

/**
 * @typedef {object} Member
 */

/**
 * @typedef {object} User
 */

/**
 * @typedef {object} API
 */

/**
 * @typedef {object} Order
 */

/**
 * @typedef {object} Backup
 */

/**
 * @typedef {object} Cookie
 */

/**
 * @typedef {object} Country
 */

/**
 * @typedef {object} Field
 */

/**
 * @typedef {object} Theme
 */

/**
 * @typedef {object} Global
 */

/**
 * @typedef {object} Locale
 */

/**
 * @typedef {object} Navigation
 */

/**
 * @typedef {object} Section
 */

/**
 * @typedef {object} Payment
 */

/**
 * @typedef {object} PaymentMethod
 */

/**
 * @typedef {object} Policy
 */

/**
 * @typedef {object} Promotion
 */

/**
 * @typedef {object} Resource
 */

/**
 * @typedef {object} Role
 */

/**
 * @typedef {object} Script
 */

/**
 * @typedef {object} SharedTemplate
 */

/**
 * @typedef {object} Tag
 */

/**
 * @typedef {object} TaxRate
 */

/**
 * @typedef {object} Unit
 */

/**
 * @typedef {object} Cart
 * @property {ID} id
 * @property {UUID} uuid
 * @property {ResourceIdentifier} resource
 * @property {ResourceUUID} resource_uuid
 * @property {ResourceIdentifier} _resource
 */

/**
 * @typedef {object} Extension an extension dataset
 * @property {ID} id
 * @property {ResourceIdentifier} _resource
 */


/**
 * @typedef {object} HTTPRequestAddition
 * @property {SessionId} sessionID
 * @property {SessionData} session
 */

/**
 * @typedef {object} SessionData
 * @property {string} [locale]
 * @property {object} [cookie_consent]
 * @property {boolean} [cookie_consent.submit]
 * @property {string[] | null} [cookie_consent.consent]
 * @property {object} [signin]
 * @property {boolean} [signin.frontend]
 * @property {boolean} [signin.backend]
 * @property {object} [guest]
 * @property {object} [member]
 * @property {object} [user]
 * @property {object} [issuer]
 * @property {SessionIssuerData} [issuer.frontend]
 * @property {SessionIssuerData} [issuer.backend]
 */

/**
 * @typedef {object} SessionIssuerData
 * @property {ResourceIdentifier} resource
 * @property {ResourceUUID} uuid
 */

/**
 * @typedef {import("express").Request & HTTPRequestAddition} HTTPRequest
 */

/**
 * @typedef {object} DatabaseConnectionOptions
 * @property {number} connectionLimit
 * @property {string} host
 * @property {string} database
 * @property {number | string} port
 * @property {string} user
 * @property {string} password
 */

/**
 * @typedef {object} DatabaseTableDefinition
 * @property {Object.<string,DatabaseColumnDefinition>} column
 * @property {object} insert
 * @property {function} defaultInsertCheck
 * @property {function} deleteColumnCheck
 */

/**
 * @typedef {object} DatabaseColumnDefinition
 * @property {string} type
 * @property {string} [name]
 * @property {boolean} [required]
 * @property {boolean} [unique]
 * @property {boolean} [unsigned]
 * @property {boolean} [auto_increment]
 * @property {boolean} [localize]
 * @property {any} [default]
 * @property {string} [on_update]
 */

/**
 * @typedef {object} DatabaseCoreTableDefinition
 * @property {DatabaseTableDefinition} setup
 */

export {}
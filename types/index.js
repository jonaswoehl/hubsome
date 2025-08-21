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
 * 
 * @callback ListenerBackend
 * @param {ListenerTarget[] | null} target
 * @param {object | null} options
 * @param {Context} utility
 */

/**
 * 
 * @callback APICallback
 * @param {object | null} options
 * @param {object} context
 * @param {Context} utility
 */

/**
 *
 * @callback ListenerFrontend
 * @param {ListenerTarget[] | null} target
 * @param {object | null} options
 * @param {object} context
 * @param {Context} utility
 */

/**
 * @typedef {object} ListenerTarget
 * @property {object} attributes
 * @property {string} tag
 * @property {string | null} type
 * @property {string | number | boolean | null} value
 */

/**
 *
 * @callback ExtensionArguments
 * @param {object | null} options
 * @param {object} context
 * @param {Context} utility
 */

/**
 * @callback EmailSend
 * sends an email either with a given or the default mailbox
 * @param {object} emailData
 * @param {string} emailData.subject
 * @param {string} emailData.html
 * @param {string} [emailData.text]
 * @param {string} [emailData.replyTo]
 * @param {"high" | "normal" | "low"} [emailData.priority]
 * @param {{filename:string,content:Buffer}[]} [emailData.attachemnts]
 * @param {object} recipientData
 * @param {string | string[]} recipientData.email
 * @param {import("@hubsome/types").Mailbox} [mailboxData]
 * @returns {Promise<void>}
 */

/**
 *
 * @typedef {import("handlebars").HelperOptions} HelperOptions
 * @property {string} options
 */

/**
 * @typedef {object} ThemeConfig
 * @property {object} information
 * @property {string} information.name
 * @property {string} information.version
 * @property {string} information.description
 * @property {string} information.author
 * @property {string} information.license
 * @property {object} [setting]
 * @property {object} [setting.client]
 * @property {string} [setting.client.root_query_selector]
 * @property {object} [setting.member]
 * @property {object} [setting.member.config]
 * @property {object} [setting.member.config.init]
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
 * @property {string} asset.path_absolute
 * @property {string} asset.directory
 * @property {object} runtime
 * @property {string} runtime.path
 * @property {string} runtime.path_absolute
 * @property {string} runtime.directory
 * @property {string} runtime.alias
 * @property {object} view
 * @property {string | null} view.path
 * @property {string} view.directory
 * @property {object} file
 * @property {string} file.path
 * @property {string} file.path_absolute
 * @property {string} file.directory
 * @property {object} media
 * @property {string} media.path
 * @property {string} media.path_absolute
 * @property {string} media.directory
 * @property {object} theme
 * @property {string} theme.path
 * @property {string} theme.path_absolute
 * @property {string} theme.directory
 * @property {object} backup
 * @property {string} backup.path
 * @property {string} backup.path_absolute
 * @property {string} backup.directory
 * @property {object} debug
 * @property {string} debug.path
 * @property {string} debug.path_absolute
 * @property {string} debug.directory
 * @property {object} certificate
 * @property {string} certificate.path
 * @property {string} certificate.path_absolute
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
 * @property {DatabaseFormat} format
 */

/**
 * @typedef {object} DatabaseFormat
 * @property {string} character_set
 * @property {string} collation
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
 * @callback ContextSharedAPIExecute
 * @param {string} route
 * @param {object} query
 * @param {HTTPMethod} [method]
 */

/**
 * @callback ContextSharedAPIRegister
 * @param {string} endpoint
 * @param {string} action
 * @param {function} callback
 * @param {object} options
 * @param {boolean} options.async
 * @param {boolean} options.restricted
 * @param {boolean} options.internal
 */

/**
 * @typedef {object} ContextShared
 * @property {object} api
 * @property {ContextSharedAPIExecute} api.execute
 * @property {ContextSharedAPIRegister} api.register
 * @property {object} core
 * @property {AppConfig} core.app
 * @property {object} database
 * @property {function} database.initialize
 * @property {object} email
 * @property {EmailSend} email.send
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
 * @property {boolean} sitemap_exclude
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
 * @property {boolean} sitemap_exclude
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
 * @property {Field[]} [field]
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
 * @property {boolean} sitemap_exclude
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
 * @property {boolean} [config.hidden]
 * @property {boolean} [config.resize]
 * @property {number} [config.width]
 * @property {number} [config.height]
 * @property {boolean} active
 * @property {string} created_at
 * @property {ResourceUUID} created_by
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {array} [field]
 * @property {ResourceIdentifier} _resource
 * @property {File[] | null} [content]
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
 * @typedef {object} Collection
 * @property {ID} id
 * @property {UUID} uuid
 * @property {Slug} slug
 * @property {"page" | "post"} type
 * @property {boolean} default
 * @property {boolean} active
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"collection"} _resource
 */

/**
 * @typedef {object} PageTemplate
 * @property {ID} [id]
 * @property {UUID} [uuid]
 * @property {Slug} slug
 * @property {string} title
 * @property {string} [description]
 * @property {string} [html]
 * @property {string} [css]
 * @property {string} [js]
 * @property {string} [meta_title]
 * @property {string} [meta_description]
 * @property {boolean} [published]
 * @property {boolean} [restricted]
 * @property {boolean} [default]
 * @property {boolean} [search_exclude]
 * @property {boolean} [sitemap_exclude]
 * @property {boolean} [param_allow]
 * @property {string | object} [config]
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {string} [url]
 * @property {string} [js_minified]
 * @property {string} [css_minified]
 * @property {"page"} [_resource]
 * @property {Field[]} [field]
 * @property {Collection[]} [collection]
 * @property {Tag[]} tag
 */

/**
 * @typedef {PageTemplate} Page
 */

/**
 * @typedef {object} Post
 * @property {ID} id
 * @property {UUID} uuid
 * @property {Slug} slug
 * @property {string} title
 * @property {string} excerpt
 * @property {string} html
 * @property {string} css
 * @property {string} js
 * @property {string} meta_title
 * @property {string} meta_description
 * @property {boolean} published
 * @property {boolean} restricted
 * @property {boolean} featured
 * @property {boolean} search_exclude
 * @property {boolean} sitemap_exclude
 * @property {boolean} param_allow
 * @property {string | object} config
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [published_at]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {string} url
 * @property {string} js_minified
 * @property {string} css_minified
 * @property {"post"} _resource
 * @property {Collection[]} [collection]
 * @property {Field[]} [field]
 */

/**
 * @typedef {Page | Post} Site
 */

/**
 * @typedef {object} Mailbox
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} title
 * @property {string} description
 * @property {string} name
 * @property {string} email
 * @property {string} server
 * @property {string} user
 * @property {string} password
 * @property {boolean} secure
 * @property {number} port
 * @property {boolean} default
 * @property {boolean} active
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"mailbox"} _resource
 */

/**
 * @typedef {object} Token
 * @property {ID} id
 * @property {UUID} uuid
 * @property {ResourceIdentifier} resource
 * @property {ResourceUUID} resource_uuid
 * @property {TokenType} type
 * @property {string} token
 * @property {string | object} config
 * @property {string} created_at
 * @property {string} expires_at
 * @property {"token"} _resource
 */

/**
 * @typedef {"signin" | "preview" | "access"} TokenType
 */

/**
 * @typedef {object} MemberTemplate
 * @property {ID} id
 * @property {UUID} uuid
 * @property {ResourceUUID} business_uuid
 * @property {Business} business
 * @property {ResourceUUID} gender_uuid
 * @property {Gender} gender
 * @property {string} first_name
 * @property {string} last_name
 * @property {string} email
 * @property {string} password
 * @property {boolean} active
 * @property {Slug} slug
 * @property {ResourceUUID} page_uuid
 * @property {boolean} sitemap_exclude
 * @property {string | object} config
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {Event[]} event
 * @property {"member"} _resource
 * @property {Field[]} [field]
 */

/**
 * @typedef {MemberTemplate} Member
 */

/**
 * @typedef {object} Membership
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} name
 * @property {string} description
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"membership"} _resource
 */

/**
 * @typedef {object} User
 * @property {ID} id
 * @property {UUID} uuid
 * @property {ResourceUUID} business_uuid
 * @property {ResourceUUID} role_uuid
 * @property {ResourceUUID} gender_uuid
 * @property {string} first_name
 * @property {string} last_name
 * @property {string} email
 * @property {boolean} active
 * @property {string | object} config
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"user"} _resource
 * @property {Business} business
 * @property {Gender} gender
 * @property {Role} role
 */

/**
 * @typedef {object} UserConfig
 * @property {object} theme
 * @property {"light" | "dark" | "auto"} theme.color
 * @property {"blank" | "frost" | "circles"} theme.background
 * @property {object} layout
 * @property {object} layout.aside
 * @property {boolean} layout.aside.open
 * @property {object} layout.navigation
 * @property {boolean} layout.navigation.open
 * @property {object} layout.file
 * @property {object} layout.file.browser
 * @property {"list" | "grid"} layout.file.browser.layout
 */

/**
 * @typedef {object} APIConfigPermission
 * @property {boolean} edit
 * @property {boolean} read
 * @property {boolean} write
 */

/**
 * @typedef {object} APIConfigResource
 * @property {boolean} active
 * @property {object} filter
 * @property {string} [filter.query]
 * @property {APIConfigPermission} permission
 */

/**
 * @typedef {object} API
 * @property {ID} id
 * @property {UUID} uuid
 * @property {ResourceUUID} token_uuid
 * @property {ResourceIdentifier} resource
 * @property {ResourceUUID} resource_uuid
 * @property {string} name
 * @property {string} description
 * @property {number} rate_limit
 * @property {string | object} config
 * @property {APIConfigPermission} config.permission
 * @property {object} config.property
 * @property {string[]} [config.property.exclude]
 * @property {Object<ResourceIdentifier,APIConfigResource>} config.resource
 * @property {boolean} active
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"api"} _resource
 * @property {Article[]} article
 * @property {Business[]} business
 * @property {File[]} file
 * @property {Member[]} member
 * @property {Membership[]} membership
 * @property {Page[]} page
 * @property {Post[]} post
 * @property {Role[]} role
 * @property {User[]} user
 * @property {Token} token
 */

/**
 * @typedef {object} APIProcessResultSuccess
 * @property {"success"} status
 * @property {string} time
 * @property {*} data
 */

/**
 * @typedef {object} APIProcessResultError
 * @property {"success"} status
 * @property {string} time
 * @property {*} error
 */

/**
 * @typedef {object} Order
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} reference_number
 * @property {ResourceUUID} resource_uuid
 * @property {ResourceIdentifier} resource
 * @property {string} shipment_street
 * @property {string} shipment_street_number
 * @property {string} shipment_city
 * @property {string} shipment_postal_code
 * @property {ResourceUUID} shipment_country_uuid
 * @property {string} invoice_street
 * @property {string} invoice_street_number
 * @property {string} invoice_city
 * @property {string} invoice_postal_code
 * @property {ResourceUUID} invoice_country_uuid
 * @property {"pending" | "cancelled" | "confirmed" | "processing" | "shipped" | "delivered" | "closed"} status
 * @property {"core" | "api" | "extension"} source
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"order"} _resource
 * @property {Field[]} field
 * @property {CartArticle[]} article
 * @property {Cart} cart
 * @property {Payment[]} payment
 * @property {object} issuer
 * @property {object} total
 * @property {object} total.net
 * @property {number} total.net.price_sales
 * @property {object} total.gross
 * @property {number} total.gross.price_sales
 * @property {OrderTaxItem[]} total.tax
 * @property {number} total.amount
 */

/**
 * @typedef {object} OrderTaxItem
 * @property {number} rate
 * @property {number} total
 */

/**
 * @typedef {object} OrderArticleSnapshot
 * @property {number} amount
 * @property {number} price_sales
 * @property {number} price_cost
 * @property {object} total
 * @property {object} total.net
 * @property {number} total.net.price_sales
 * @property {number} total.net.price_cost
 * @property {number} tax_rate
 * @property {string} currency
 * @property {string} name
 * @property {number | string} reference_number
 * @property {string} comment
 */

/**
 * @typedef {object} Backup
 * @property {ID} id
 * @property {UUID} uuid
 * @property {ResourceUUID} file_uuid
 * @property {string} name
 * @property {ResourceIdentifier} resource
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"backup"} _resource
 */

/**
 * @typedef {object} Cookie
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} code
 * @property {string} name
 * @property {"essential" | "functional" | "performance" | "marketing"} type
 * @property {string} description
 * @property {ResourceUUID} business_uuid
 * @property {boolean} necessary
 * @property {boolean} active
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"cookie"} _resource
 */

/**
 * @typedef {object} Country
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} name
 * @property {string} language
 * @property {"Europa" | "Asien" | "Nordamerika" | "Südamerika" | "USA" | "Australien"} continent
 * @property {string} locale
 * @property {string} iso_code_a2
 * @property {string} iso_code_a3
 * @property {ResourceUUID} currency_uuid
 * @property {"country"} _resource
 * @property {Currency} currency
 * @property {string} locale_region
 */

/**
 * @typedef {object} Field
 * @property {ID} [id]
 * @property {UUID} [uuid]
 * @property {string} code
 * @property {ResourceIdentifier} [resource]
 * @property {"text" | "html" | "variable" | "decimal" | "decimal_precise" | "integer" | "boolean" | "select" | "select_custom" | "multi_select" | "media" | "file" | "date" | "color"} type
 * @property {ResourceIdentifier} [source_resource]
 * @property {string[]} [source_option] the selectable options in case of `type: select custom`
 * @property {string} name
 * @property {string} [description]
 * @property {string} [prefix]
 * @property {string} [suffix]
 * @property {boolean} [localize]
 * @property {boolean} [api_exclude]
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"field"} [_resource]
 */

/**
 * @typedef {object} Theme
 * @property {ID} id
 * @property {UUID} uuid
 * @property {ResourceUUID} file_uuid
 * @property {string} name
 * @property {string} version
 * @property {string} description
 * @property {string} author
 * @property {string} license
 * @property {string | object} config
 * @property {boolean} active
 * @property {boolean} default
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"theme"} _resource
 * @property {File} file
 */

/**
 * @typedef {object} Global
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} code
 * @property {string} name
 * @property {string} value
 * @property {boolean} localize
 * @property {string} description
 * @property {boolean} encrypt
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"global"} _resource
 */

/**
 * @typedef {object} Locale
 * @property {ID} id
 * @property {ResourceUUID} uuid
 * @property {ResourceIdentifier} resource
 * @property {ResourceUUID} resource_uuid
 * @property {string} resource_property
 * @property {Date | string} updated_at
 * @property {ResourceUUID} updated_by
 */

/**
 * @typedef {object} Navigation
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} code
 * @property {"backend" | "frontend"} type
 * @property {string} name
 * @property {string} title
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"navigation"} _resource
 * @property {Section[]} section
 */

/**
 * @typedef {object} Section
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} title
 * @property {boolean} subdivided
 * @property {number} position
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"section"} _resource
 * @property {Site[]} item
 */

/**
 * @typedef {object} Payment
 * @property {ID} id
 * @property {UUID} uuid
 * @property {ResourceUUID} payment_method_uuid
 * @property {number} amount
 * @property {string | object} config
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"payment"} _resource
 * @property {PaymentMethod} payment_method
 */

/**
 * @typedef {object} PaymentMethod
 * @property {ID} id
 * @property {UUID} uuid
 * @property {"invoice" | "pre_payment" | "cash" | "paypal"} type
 * @property {string} code
 * @property {string} name
 * @property {string} description
 * @property {string} business_uuid
 * @property {string | object} config
 * @property {boolean} active
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"payment_method"} _resource
 * @property {Business} business
 */

/**
 * @typedef {object} Policy
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} code
 * @property {string} name
 * @property {boolean} active
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"policy"} _resource
 * @property {Business[]} business
 * @property {Member[]} member
 * @property {Membership[]} membership
 */

/**
 * @typedef {object} Promotion
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} title
 * @property {string} description
 * @property {string} disclaimer
 * @property {string | Date} start_at
 * @property {string | Date} end_at
 * @property {string | Date} published_at
 * @property {boolean} active
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"promotion"} _resource
 * @property {Article[]} article
 * @property {Voucher[]} voucher
 */

/**
 * @typedef {"content" | "profile" | "sales"} ComponentType
 */

/**
 * @typedef {object} Resource
 * @property {ID} [id]
 * @property {UUID} [uuid]
 * @property {string} code
 * @property {string} name
 * @property {string} [description]
 * @property {ResourceTemplate} template
 * @property {string} [identifier]
 * @property {boolean} [backend_component_hidden]
 * @property {ComponentType} [backend_component_type]
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"resource"} [_resource]
 * @property {Field[]} [field]
 */

/**
 * @typedef {"article" | "business" | "member" | "membership" | "page" | "post" | "shared"} ResourceTemplate
 */

/**
 * @typedef {object} Role
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} code
 * @property {string} name
 * @property {string} description
 * @property {boolean} default
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"role"} _resource
 * @property {User[]} user
 * @property {Component[]} component
 */

/**
 * @typedef {object} Component
 * @property {ID} id
 * @property {UUID} uuid
 * @property {"site"} kind
 * @property {ComponentType} type
 * @property {string} code
 * @property {string} name
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"component"} _resource
 */

/**
 * @typedef {object} Script
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} name
 * @property {string} code
 * @property {string} description
 * @property {string} source
 * @property {boolean} defer
 * @property {boolean} async
 * @property {string} js
 * @property {boolean} active
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"script"} _resource
 * @property {Cookie[]} cookie
 * @property {Page[]} page
 */

/**
 * @typedef {object} SharedTemplate
 * @property {ID} id
 * @property {UUID} uuid
 * @property {Slug} slug
 * @property {ResourceUUID} page_uuid
 * @property {boolean} sitemap_exclude
 * @property {boolean} active
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {ResourceTemplate} _resource
 * @property {string} _resource_alias
 * @property {Field[]} [field]
 */

/**
 * @typedef {object} Tag
 * @property {ID} id
 * @property {UUID} uuid
 * @property {Slug} slug
 * @property {string} name
 * @property {string} description
 * @property {boolean} internal
 * @property {boolean} active
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"tag"} _resource
 */

/**
 * @typedef {object} TaxRate
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} name
 * @property {number} rate
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"tax_rate"} _resource
 */

/**
 * @typedef {object} Unit
 * @property {ID} id
 * @property {UUID} uuid
 * @property {"Gewicht" | "Menge" | "Volumen"} type
 * @property {string} name
 * @property {string} symbol
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"unit"} _resource
 */

/**
 * @typedef {object} Currency
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} name
 * @property {string} iso_code
 * @property {string} symbol
 * @property {"currency"} _resource
 */

/**
 * @typedef {object} Gender
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} code
 * @property {string} name
 * @property {string} salutation_formal
 * @property {string} salutation_informal
 * @property {"gender"} _resource
 */

/**
 * @typedef {object} Share
 * @property {ID} id
 * @property {UUID} uuid
 * @property {string} name
 * @property {ResourceIdentifier} resource
 * @property {ResourceUUID} resource_uuid
 * @property {string} message
 * @property {ResourceUUID} token_uuid
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {string | Date} expires_at
 * @property {"share"} _resource
 */

/**
 * @typedef {object} Event
 * @property {ID} id
 * @property {UUID} uuid
 * @property {ResourceIdentifier} resource
 * @property {ResourceUUID} resource_uuid
 * @property {"create" | "signin" | "update" | "delete"} event
 * @property {string} [created_at]
 */

/**
 * @typedef {object} Guest
 * @property {ID} id
 * @property {ResourceUUID} uuid
 * @property {ResourceUUID} [gender_uuid]
 * @property {string} [first_name]
 * @property {string} [last_name]
 * @property {string} [email]
 * @property {SessionId} session_id
 * @property {GuestConfig} config
 * @property {"guest"} [_resource]
 */

/**
 * @typedef {object} GuestConfig
 * @property {object} custom
 */

/**
 * @typedef {object} Cart
 * @property {ID} id
 * @property {UUID} uuid
 * @property {ResourceIdentifier} resource
 * @property {ResourceUUID} resource_uuid
 * @property {"cart"} _resource
 */

/**
 * @typedef {object} ResourceHasResource
 * @property {ID} id
 * @property {ResourceUUID} uuid
 * @property {ResourceUUID} source_resource_uuid
 * @property {ResourceIdentifier} source_resource
 * @property {ResourceUUID} target_resource_uuid
 * @property {ResourceIdentifier} target_resource
 * @property {string | object} config
 */

/**
 * @typedef {object} Voucher
 * @property {ID} id
 * @property {ResourceUUID} uuid
 * @property {string} code
 * @property {string} type
 * @property {number} value
 * @property {string} description
 * @property {boolean} active
 * @property {string | object} config
 * @property {string | Date} start_at
 * @property {string | Date} end_at
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {"voucher"} _resource
 */

/**
 * @typedef {object} CartArticleExtendingData
 * @property {number} amount
 * @property {string} comment
 * @property {object} total
 * @property {object} total.net
 * @property {number} total.net.price_sales
 * @property {number} total.net.price_cost
 * @property {number} total.net.marge
 * @property {object} total.gross
 * @property {number} total.gross.price_sales
 * @property {OrderArticleSnapshot} snapshot
 */

/**
 * @typedef {Article & CartArticleExtendingData} CartArticle
 */

/**
 * @typedef {object} Extension an extension dataset
 * @property {ID} id
 * @property {ResourceUUID} uuid
 * @property {string} code
 * @property {ExtensionConfig["information"]["name"]} name
 * @property {ExtensionConfig["information"]["version"]} version
 * @property {ExtensionConfig["information"]["author"]} author
 * @property {object | null} data
 * @property {ExtensionConfig} config
 * @property {boolean} active
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {ResourceIdentifier} _resource
 */

/**
 * @typedef {object} Template
 * @property {ID} id
 * @property {ResourceUUID} uuid
 * @property {"view" | "layout" | "partial"} type
 * @property {"email" | "page" | "post" | "shared"} kind
 * @property {"signin" | "signup" | "password_reset" | "order_created" | "order_updated" | "order_cancelled" | string} code
 * @property {string} name
 * @property {string} html
 * @property {string} css
 * @property {string} js
 * @property {Template[] | null} parent
 * @property {boolean} inline_css
 * @property {boolean} default
 * @property {string} [created_at]
 * @property {ResourceUUID} [created_by]
 * @property {string} [updated_at]
 * @property {ResourceUUID} [updated_by]
 * @property {string | null} css_minified
 * @property {string | null} js_minified
 * @property {ResourceIdentifier} _resource
 */

/**
 * @typedef {object} HTTPRequestAddition
 * @property {SessionId} sessionID
 * @property {SessionData} session
 */

/**
 * @typedef {object} Session
 * @property {SessionData} data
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
 * @property {boolean} [signin.private]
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
 * @property {import("mysql2").TypeCast} typeCast
 */

/**
 * @typedef {object} DatabaseTableDefinition
 * @property {Object.<string,DatabaseColumnDefinition>} column
 * @property {object[]} [insert]
 * @property {string[]} [check]
 * @property {function} [defaultInsertCheck]
 * @property {function} [deleteColumnCheck]
 */

/**
 * @typedef {Object.<string,DatabaseCoreTableDefinition>} DatabaseTablesDefinition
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

/**
 * @typedef {object} ExtendableResource
 * @property {ResourceIdentifier} resource
 * @property {string} code
 */

/**
 * @typedef {object} Setting
 * @property {object} core
 * @property {SettingCoreAccess} core.access
 * @property {SettingCoreArticle} core.article
 * @property {SettingCoreLanguage} core.language
 * @property {SettingCoreLink} core.link
 * @property {SettingCoreLinkage} core.linkage
 * @property {SettingCoreRouter} core.router
 * @property {SettingCoreSecurity} core.security
 * @property {SettingCoreSEO} core.seo
 * @property {SettingCoreSocial} core.social
 * @property {SettingCoreStatus} core.status
 */

/**
 * @typedef {object} SettingCoreAccessPrivatePasswordDataset
 * @property {string} value
 * @property {string} [description]
 */

/**
 * @typedef {object} SettingCoreAccess
 * @property {object} frontend
 * @property {object} frontend.member
 * @property {boolean} frontend.member.active
 * @property {string} frontend.member.filter
 * @property {object} backend
 * @property {object} backend.user
 * @property {boolean} backend.user.active
 * @property {string} backend.user.filter
 * @property {object} private
 * @property {boolean} private.active
 * @property {SettingCoreAccessPrivatePasswordDataset[]} private.password
 */

/**
 * @typedef {object} SettingCoreArticle
 * @property {object} relationship
 * @property {object} relationship.parent
 * @property {boolean} relationship.parent.inherit
 * @property {boolean} relationship.parent.overwrite
 */

/**
 * @typedef {object} SettingCoreBrand
 * @property {object} business
 * @property {ResourceUUID} business.uuid
 */

/**
 * @typedef {object} SettingCoreLanguage
 * @property {ResourceUUID[]} available
 * @property {"parameter" | "query" | "session"} method
 */

/**
 * @typedef {object} SettingCoreLink
 * @property {object} root
 * @property {string} root.name
 * @property {string} root.url
 * @property {object} backend
 * @property {string} backend.namespace
 */

/**
 * @typedef {object} LinkageClient
 * @property {string} domain
 * @property {ResourceUUID} api_uuid
 * @property {boolean} active
 */

/**
 * @typedef {object} LinkageServer
 * @property {string} domain
 * @property {string} token
 * @property {boolean} overwrite
 * @property {boolean} active
 */

/**
 * @typedef {object} SettingCoreLinkage
 * @property {LinkageServer[]} server
 * @property {LinkageClient[]} client
 */

/**
 * @typedef {object} RouterRoute
 * @property {string} url_source
 * @property {string} url_target
 * @property {string} http_status
 * @property {boolean} active
 */

/**
 * @typedef {object} SettingCoreRouter
 * @property {RouterRoute[]} routes
 * @property {boolean} active
 */

/**
 * @typedef {object} SettingCoreSecurity
 * @property {object} session
 * @property {object} session.general
 * @property {string} session.general.secret
 * @property {string} session.general.key
 * @property {number} session.general.window
 * @property {object} session.api
 * @property {number} session.api.window
 * @property {object} session.signin
 * @property {object} session.signin.token
 * @property {number} session.signin.token.window
 * @property {number} session.signin.token.window_offset
 * @property {object} token
 * @property {number} token.length
 */

/**
 * @typedef {object} RobotRule
 * @property {string} user_agent
 * @property {string[] | null} allow
 * @property {string[] | null} disallow
 */

/**
 * @typedef {object} SettingCoreSEO
 * @property {object} robots
 * @property {RobotRule[]} robots.rules
 */

/**
 * @typedef {object} SettingCoreSocial
 * @property {object} facebook
 * @property {string} facebook.url
 * @property {object} linkedin
 * @property {string} linkedin.url
 * @property {object} youtuube
 * @property {string} youtube.url
 * @property {object} website
 * @property {string} website.url
 */

/**
 * @typedef {object} SettingCoreStatus
 * @property {object} maintenance
 * @property {boolean} maintenance.active
 * @property {object} setup
 * @property {boolean} setup.complete
 */

/**
 * @typedef {string} TerminologyResourceDataset
 */

/**
 * @typedef {object} SettingCoreTerminology
 * @property {object} resource
 * @property {TerminologyResourceDataset} resource.api
 * @property {TerminologyResourceDataset} resource.article
 * @property {TerminologyResourceDataset} resource.backup
 * @property {TerminologyResourceDataset} resource.business
 * @property {TerminologyResourceDataset} resource.cart
 * @property {TerminologyResourceDataset} resource.cookie
 * @property {TerminologyResourceDataset} resource.component
 * @property {TerminologyResourceDataset} resource.country
 * @property {TerminologyResourceDataset} resource.currency
 * @property {TerminologyResourceDataset} resource.email
 * @property {TerminologyResourceDataset} resource.event
 * @property {TerminologyResourceDataset} resource.extension
 * @property {TerminologyResourceDataset} resource.field
 * @property {TerminologyResourceDataset} resource.file
 * @property {TerminologyResourceDataset} resource.gender
 * @property {TerminologyResourceDataset} resource.global
 * @property {TerminologyResourceDataset} resource.guest
 * @property {TerminologyResourceDataset} resource.event
 * @property {TerminologyResourceDataset} resource.locale
 * @property {TerminologyResourceDataset} resource.mailbox
 * @property {TerminologyResourceDataset} resource.member
 * @property {TerminologyResourceDataset} resource.membership
 * @property {TerminologyResourceDataset} resource.navigation
 * @property {TerminologyResourceDataset} resource.order
 * @property {TerminologyResourceDataset} resource.page
 * @property {TerminologyResourceDataset} resource.policy
 * @property {TerminologyResourceDataset} resource.post
 * @property {TerminologyResourceDataset} resource.promotion
 * @property {TerminologyResourceDataset} resource.resource
 * @property {TerminologyResourceDataset} resource.role
 * @property {TerminologyResourceDataset} resource.script
 * @property {TerminologyResourceDataset} resource.session
 * @property {TerminologyResourceDataset} resource.share
 * @property {TerminologyResourceDataset} resource.tag
 * @property {TerminologyResourceDataset} resource.tax_rate
 * @property {TerminologyResourceDataset} resource.theme
 * @property {TerminologyResourceDataset} resource.token
 * @property {TerminologyResourceDataset} resource.unit
 * @property {TerminologyResourceDataset} resource.user
 * @property {TerminologyResourceDataset} resource.voucher
 * @property {object} action
 * @property {string} action.add
 * @property {string} action.delete
 */

/**
 * @typedef {object} AcceptLanguageHeaderDefinition
 * @property {string} language
 * @property {string} locale
 * @property {number} quality
 */

/**
 * @typedef {object} CoreStatusConnection
 * @property {boolean} authorized
 * @property {Date | string} updated_at
 * @property {Object<ResourceIdentifier,APIConfigResource>} permission
 * @property {API["rate_limit"]} rate_limit
 * @property {ResourceIdentifier[]} resource
 */

/**
 * @typedef {object} DatabaseTableSizeDatasetExtension
 * @property {CoreStatusSystemDataset} size
 */

/**
 * @typedef {object} CoreStatusSystem
 * @property {object} cpu
 * @property {number} cpu.user
 * @property {number} cpu.system
 * @property {object} database
 * @property {(DatabaseTableSizeDataset & DatabaseTableSizeDatasetExtension)[]} database.table
 * @property {object} host
 * @property {string} host.architecture
 * @property {string} host.platform
 * @property {import("os").CpuInfo[]} host.processor
 * @property {CoreStatusSystemDataset} host.uptime
 * @property {object} host.node
 * @property {string} host.node.version
 * @property {object} instance
 * @property {object} instance.backend
 * @property {Setting["core"]["link"]["backend"]["namespace"]} instance.backend.namespace
 * @property {Setting["core"]["link"]["root"]["url"]} instance.backend.url
 * @property {Setting["core"]["link"]["root"]["name"]} instance.name
 * @property {Setting["core"]["link"]["root"]["url"]} instance.url
 * @property {CoreStatusSystemInstanceVersion} instance.version
 * @property {object} memory
 * @property {CoreStatusSystemDataset} memory.free
 * @property {CoreStatusSystemDataset} memory.total
 * @property {CoreStatusSystemDataset} memory.rss
 * @property {object} memory.heap
 * @property {CoreStatusSystemDataset} memory.heap.total
 * @property {CoreStatusSystemDataset} memory.heap.used
 * @property {CoreStatusSystemDataset} memory.external
 * @property {CoreStatusSystemDataset} memory.array_buffers
 * @property {object} server
 * @property {object} server.request
 * @property {CoreStatusSystemRequestDataset} server.request.frontend
 * @property {object} storage
 * @property {CoreStatusSystemDataset} storage.total
 * @property {CoreStatusSystemDataset} storage.free
 * @property {CoreStatusSystemDataset} storage.file
 * @property {CoreStatusSystemDataset} storage.database
 * 
 * @property {CoreStatusSystemDataset} uptime
 */

/**
 * @typedef {object} CoreStatusSystemDataset
 * @property {number} value
 * @property {string} unit
 * @property {string} compiled
 */

/**
 * @typedef {object} CoreStatusSystemRequestDataset
 * @property {number} per_minute
 * @property {number} per_second
 */

/**
 * @typedef {object} CoreStatusSystemInstanceVersion
 * @property {string} public
 * @property {object} hash
 * @property {string} hash.full
 * @property {string} hash.short
 * @property {string} subject
 * @property {string[]} file
 * @property {Date} created_at
 */

/**
 * @typedef {object} FieldType
 * @property {string} uuid
 * @property {string} name
 * @property {"TEXT" | "VARCHAR(255)" | "DECIMAL(20,4)" | "DECIMAL(20,8)" | "BIGINT(20)" | "BOOLEAN" | "VARCHAR(50)" | "DATETIME"} sql_type
 */

/**
 * @typedef {object} ExtensionConfig
 * @property {object} information
 * @property {string} information.name
 * @property {string} information.version
 * @property {string} information.description
 * @property {string} information.author
 * @property {string} information.license
 * @property {object} setting
 * @property {object} setting.core
 * @property {object} setting.core.api
 * @property {Object<string,Object<string,ExtensionConfigApiEndpointDefinition>>} setting.core.api.register
 * @property {object} setting.core.callback
 * @property {string} setting.core.callback.boot
 */

/**
 * @typedef {object} ExtensionConfigApiEndpointDefinition
 * @property {HTTPMethod} method
 * @property {string} callback
 * @property {boolean} async
 * @property {boolean} restricted
 * @property {boolean} internal
 */

/**
 * @typedef {object} InputValidationResult
 * @property {boolean} valid
 * @property {string} request
 * @property {string} error
 */

/**
 * @typedef {object} DatabaseTableSizeDataset
 * @property {string} name
 * @property {number} size
 * @property {number} amount
 */

export {};

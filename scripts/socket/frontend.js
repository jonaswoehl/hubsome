import * as core from "../core/index.js";
import * as database from "../database/index.js";
import * as email from "../email/index.js";
import * as shared from "../shared/index.js";
import * as route from "../route/index.js";

export default async function(io, socket, sessionData) {
  /**
   * 
   * @returns 
   */
  function getSessionMember() {
    return new Promise(async function(resolve, reject) {
      try {
        if ("member" in sessionData.data) {
          const member = await database.member.data.get(sessionData.data.member.uuid);
          resolve(member)
        } else {
          resolve(null)
        }
      } catch(error) {
        reject(error)
      }
    })
  }
  /**
   * 
   * @returns 
   */
  function getSessionAdvisor() {
    return new Promise(async function(resolve, reject) {
      try {
        if ("advisor" in sessionData.data) {
          const advisor = await database.advisor.data.get(sessionData.data.advisor.uuid);
          resolve(advisor)
        } else {
          resolve(null)
        }
      } catch(error) {
        reject(error)
      }
    })
  }

  function getSessionUser() {
    return new Promise(async function(resolve, reject) {
      try {
        if ("user" in sessionData.data) {
          const user = await database.user.data.get(sessionData.data.user.uuid);
          resolve(user)
        } else {
          resolve(null)
        }
      } catch(error) {
        reject(error)
      }
    })
  }
  /**
   * 
   * @returns an object containing the detected resource and its uuid
   */
  function getSessionResource() {
    return new Promise(async function(resolve, reject) {
      let resource = null;
      let resourceUuid = null;
      try {
        const member = await getSessionMember();
        if (member == null) {
          throw "no session member found"
        }
        resource = "member";
        resourceUuid = member.uuid;
      } catch(error) {
        // to do
      }
      try {
        const advisor = await getSessionAdvisor();
        if (advisor == null) {
          throw "no session advisor found"
        }
        resource = "advisor";
        resourceUuid = advisor.uuid;
      } catch(error) {
        // to do
      }
      // return the detected resource
      if (resource !== null && resourceUuid !== null) {
        resolve({
          resource: resource,
          uuid: resourceUuid 
        })
      } else {
        resolve(null)
      }
    })
  }

  function getReq() {
    return new Promise(async function(resolve, reject) {
      const member = await getSessionMember();
      const advisor = await getSessionAdvisor();
      const req = {
        session: {
          advisor: advisor,
          member: member
        }
      }
      resolve(req)
    })
  }
  // --------------------------------------------------
  // routes
  // --------------------------------------------------
  socket.on("advisor/config/get", async function() {
    try {
      let advisor = await getSessionAdvisor();
      let config = await database.advisor.config.getCustom(advisor.uuid);
      socket.emit("advisor/config/get", {
        status: "success",
        config: config
      })
    } catch(error) {
      socket.emit("advisor/config/get", {
        status: "error",
        error: error
      })
    }
  })
  socket.on("advisor/config/update", async function(data) {
    try {
      let advisor = await getSessionAdvisor();
      if (typeof data == "object") {
        await database.advisor.config.updateCustom(data, advisor.uuid);
      };
      socket.emit("advisor/config/update", {
        status: "success"
      })
    } catch(error) {
      socket.emit("advisor/config/update", {
        status: "error",
        error: error
      })
    }
  })
  socket.on("advisor/config/get", async function() {
    try {
      const advisor = await getSessionAdvisor();
      const config = await database.advisor.config.getCustom(advisor.uuid);
      socket.emit("advisor/config/get", {
        status: "success",
        config: config
      })
    } catch(error) {
      socket.emit("advisor/config/get", {
        status: "error",
        error: error
      })
    }
  })
  socket.on("advisor/config/update", async function(data) {
    try {
      const advisor = await getSessionAdvisor();
      if (typeof data == "object") {
        await database.advisor.config.updateCustom(data, advisor.uuid);
      };
      socket.emit("advisor/config/update", {
        status: "success"
      })
    } catch(error) {
      socket.emit("advisor/config/update", {
        status: "error",
        error: error
      })
    }
  })
  socket.on("member/config/get", async function() {
    try {
      const member = await getSessionMember();
      const config = await database.member.config.getCustom(member.uuid);
      socket.emit("member/config/get", {
        status: "success",
        config: config
      })
    } catch(error) {
      socket.emit("member/config/get", {
        status: "error",
        error: error
      })
    }
  })
  socket.on("member/config/update", async function(data) {
    try {
      const member = await getSessionMember();
      if (typeof data == "object") {
        await database.member.config.updateCustom(data, member.uuid);
      };
      socket.emit("member/config/update", {
        status: "success"
      })
    } catch(error) {
      socket.emit("member/config/update", {
        status: "error",
        error: error
      })
    }
  })
  socket.on("member/config/email/update/all/update", async function(data) {
    try {
      const member = await getSessionMember();
      const memberConfig = await database.member.config.get(member.uuid);
      if (data === false) {
        for (let key in memberConfig.email.update) {
          memberConfig.email.update[key] = false
        }        
      }
      memberConfig.email.update.all = data;
      await database.member.config.update(member.uuid, memberConfig);
      socket.emit("member/config/email/update/all/update", {
        status: "success"
      })
    } catch(error) {
      socket.emit("member/config/email/update/all/update", {
        status: "error",
        error: error
      })
    }
  })
  socket.on("member/config/email/update/inquiry/update", async function(data) {
    try {
      const member = await getSessionMember();
      const memberConfig = await database.member.config.get(member.uuid);
      memberConfig.email.update.inquiry = data;
      await database.member.config.update(member.uuid, memberConfig);
      socket.emit("member/config/email/update/inquiry/update", {
        status: "success"
      })
    } catch(error) {
      socket.emit("member/config/email/update/inquiry/update", {
        status: "error",
        error: error
      })
    }
  })
  socket.on("member/config/email/update/share/update", async function(data) {
    try {
      const member = await getSessionMember();
      const memberConfig = await database.member.config.get(member.uuid);
      memberConfig.email.update.share = data;
      await database.member.config.update(member.uuid, memberConfig);
      socket.emit("member/config/email/update/share/update", {
        status: "success"
      })
    } catch(error) {
      socket.emit("member/config/email/update/share/update", {
        status: "error",
        error: error
      })
    }
  })
  // --------------------------------------------------
  // cart
  // --------------------------------------------------  
  socket.on("cart/article/add", async function(data, callback) {
    try {
      const sessionResource = await getSessionResource();
      if (sessionResource == null) {
        throw "no session resource found"
      }
      const sessionCart = await database.cart.data.getByResource(sessionResource.resource, sessionResource.uuid);
      let cartUuid = null;
      if (sessionCart == null) {
        cartUuid = shared.uuid.create();
        await database.cart.data.create(cartUuid, sessionResource.resource, sessionResource.uuid);
      } else {
        cartUuid = sessionCart.uuid;
      }
      await database.cartHasResource.article.addArticle(cartUuid, data.article_uuid);
      await core.cache.core.initializeDatabaseCart();
      await core.cache.session.updateSessionResourceCart(sessionResource.uuid, sessionResource.resource, sessionData.session_id);
      callback({
        status: "success"     
      })
    } catch(error) {
      callback({
        status: "error",
        error: error        
      })
    }
  })

  socket.on("cart/article/remove", async function(data) {
    try {
      const sessionResource = await getSessionResource();
      if (sessionResource == null) {
        throw "no session resource found"
      }
      const sessionCart = await database.cart.data.getByResource(sessionResource.resource, sessionResource.uuid);
      if (sessionCart === null) {
        throw "no session cart found"
      }
      await database.cartHasResource.article.removeArticle(sessionCart.uuid, data.article_uuid);
      await core.cache.session.updateSessionResourceCart(sessionResource.uuid, sessionResource.resource, sessionData.session_id);
      socket.emit("cart/article/remove", {
        status: "success"
      })
    } catch(error) {
      socket.emit("cart/article/remove", {
        status: "error",
        error: error
      })
    }
  })

  // --------------------------------------------------
  // order
  // --------------------------------------------------
  socket.on("order/create", async function(callback) {
    try {
        const sessionResource = await getSessionResource();
        const sessionCart = await database.cart.data.getByResource(sessionResource.resource, sessionResource.uuid);
        if (sessionCart === null) {
            throw "no session cart found"
        }
        const orderUuid = shared.uuid.create();
        await database.order.data.createFromCart(sessionCart.uuid, orderUuid);
        core.cache.session.clearSessionResourceCart(sessionResource.resource, sessionData.session_id);
        await core.cache.core.initializeDatabaseCart();
        const orderData = await database.order.data.get(orderUuid);
        callback({
            status: "success",
            order: orderData
        })
    } catch(error) {
        callback({
            status: "error",
            error: error
        })
    }
  })

  // --------------------------------------------------
  // chats
  // --------------------------------------------------
  socket.on("chat/create", async function(callback) {
    try {
      const sessionResource = await getSessionResource();
      const chatUuid = shared.uuid.create();
      await database.chat.data.create(chatUuid, sessionResource.resource, sessionResource.uuid);
      await database.chat.data.setActive(chatUuid, true);
      socket.join(`chat/${chatUuid}`);
      callback({
        status: "success",
        uuid: chatUuid
      })
    } catch(error) {
      callback({
        status: "error",
        error: error
      })
    }
  })
  socket.on("chat/request", async function(data) {
    try {
      if ("chat_uuid" in data == false) {
        throw "no chat uuid provided"
      }
      const chatUuid = data.chat_uuid;
      const sessionResource = await getSessionResource();
      const permission = await database.chat.data.validateResource(chatUuid, sessionResource.resource, sessionResource.uuid);
      if (permission == false) {
        throw "permission denied"
      }
      const messageUuid = shared.uuid.create();
      await database.message.data.create(sessionResource.uuid, sessionResource.resource, data.message, messageUuid);
      await database.chatHasResource.message.create(chatUuid, messageUuid);
      const message = await database.message.data.get(messageUuid);
      socket.join(`chat/${chatUuid}`);
      socket.to(`chat/${chatUuid}`).emit(`chat/${chatUuid}`, {
        status: "success",
        data: message
      })
      socket.emit("chat/request", {
        status: "success"
      });
    } catch(error) {
      socket.emit("chat/request", {
        status: "error",
        error: error
      })
    }
  })
  socket.on("chat/response", async function(data, callback) {
    try {
      if ("chat_uuid" in data == false) {
        throw "no chat uuid provided"
      }
      const chatUuid = data.chat_uuid;
      const messageUuid = shared.uuid.create();
      await database.message.data.create(data.advisor_uuid, "advisor", data.message, messageUuid);
      await database.chatHasResource.message.create(chatUuid, messageUuid);
      const message = await database.message.data.get(messageUuid);
      socket.join(`chat/${chatUuid}`);
      socket.to(`chat/${chatUuid}`).emit(`chat/${chatUuid}`, {
        status: "success",
        data: message
      })
      callback({
        status: "success"
      })
    } catch(error) {
      callback({
        status: "error",
        error: error
      })
    }
  })

  socket.on("chat/room/connect", function(data, callback) {
    try {
      socket.join(`chat/${data.chat_uuid}`);
      callback({
        status: "success"
      })
    } catch(error) {
      callback({
        status: "error",
        error: error
      })
    }
  })

  // --------------------------------------------------
  // inquiries
  // --------------------------------------------------
  socket.on("inquiry/create", async function(data) {
    try {
      const sessionResource = await getSessionResource();
      if (sessionResource == null) {
        throw "no session resource found"
      }
      const uuid = shared.uuid.create();
      await database.inquiry.data.create(data.title, null, "open", uuid);
      await database.inquiryHasResource[sessionResource.resource].update({
        inquiry_uuid: uuid,
        resource: [sessionResource.uuid],
        config: null
      })
      socket.emit("inquiry/create", {
        status: "success"
      })
    } catch(error) {
      socket.emit("inquiry/create", {
        status: "error",
        error: error
      })
    }
  });

  socket.on("inquiry/reply", async function(data, callback) {
    try {
      const sessionResource = await getSessionResource();
      if (resource == null) {
        throw "no resource found in session"
      }
      const messageUuid = shared.uuid.create();
      await database.message.data.create(sessionResource.uuid, sessionResource.resource, data.message, messageUuid);
      await database.inquiryHasResource.message.create(data.inquiry_uuid, data.message);
      callback({
        status: "success"
      })
    } catch(error) {
      callback({
        status: "error",
        error: error
      })
    }
  })

  // --------------------------------------------------
  // cookie
  // --------------------------------------------------
  socket.on("cookie/consent", async function(data, callback) {
    try {
      await database.session.data.updateCookieConsent(sessionData.session_id, data.consent);
      callback({
        status: "success"
      })
    } catch(error) {
      callback({
        status: "error",
        error: error
      })
    }
  })  

  // --------------------------------------------------
  // search
  // --------------------------------------------------
  socket.on("search", async function(data, callback) {
    try {
      if ("query" in data === false) {
        throw "no query parameter defined"
      }
      const sessionResource = await getSessionResource();
      console.log(sessionResource)
      const query = data.query;
      const cacheSession = core.cache.session.get(sessionData.session_id);
      const cache = cacheSession.session[sessionResource.resource];
      const result = {};
      if (shared.regex.validSearchCharacter.test(query) === false) {
        throw "invalid search query"
      } else {
        for (const parentKey in cache) {
            if ("resource" in data && data.resource.includes(parentKey) === false) {
                continue
            }
            // initialize the set inside the results object
            // needs to be a set since an item can match for multiple properties (e.g. "name", "description" if they both contain the article name)
            // may be empty after the filtering if not matches where found
            result[parentKey] = new Set();
            // initialize the array that will hold all properties that will be filtered for
            const targetProperty = getSearchProperty(parentKey);
            // iterate over the filterable properties to check for matches
            for (const targetPropertyItem of targetProperty) {
                // iterate over all searchable resources
                if (cache[parentKey] !== null) {
                for (const cacheItem of cache[parentKey]) {
                    // check if the desired property is a searchable string and check if the query matches
                    if (typeof cacheItem[targetPropertyItem] === "string" && cacheItem[targetPropertyItem].toLowerCase().includes(query.toLowerCase())) {
                    // if a match was found the respective item appended to the result object
                    result[parentKey].add(cacheItem)
                    }              
                }                  
                }
            }
            result[parentKey] = [...result[parentKey]]
        }        
      }
      callback({
        status: "success",
        query: query,
        data: result
      })
    } catch(error) {
      callback({
        status: "error",
        error: error
      })
    }
  })

  function getSearchProperty(resource) {
    const property = [];
    switch (resource) {
        case "advisor":
            property.push("first_name", "last_name", "position")
          break;
        case "article":
            property.push("name", "reference_number", "description")
          break;
        case "article_group":
            property.push("name")
          break;
        case "file":
            property.push("name", "display_name", "description")
          break;
        case "inquiry":
            property.push("title")
          break;
        case "page":
            property.push("url", "title", "html", "slug")
          break;
        case "post":
            property.push("url", "title", "html", "slug")
          break;
      }
      return property
  }

    socket.on("search/index", function(data, callback) {
        try {
            const cache = core.cache.session.get(sessionData.session_id);
            callback({
                status: "success",
                data: cache
            })
        } catch(error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
  

  // --------------------------------------------------
  // rendering
  // --------------------------------------------------
  socket.on("render/partial", async function(data, callback) {
    try {
      const context = await getContext();
      if ("options" in data === false || typeof data.options !== "object") {
        data.options = {};
      }
      const themeActive = core.cache.theme.get("data");
      if (themeActive === null) {
        throw "no active theme found"
      }
      core.engine.frontend.renderView(`content/themes/${themeActive.file.name}/views/partials/${data.path}.hbs`, {...context, ...data.options, ...{
        layout: false
      }}, function(error, html) {
        if (error) {
          throw error
        } else {
          callback({
            status: "success",
            data: html
          })
        }
      })
    } catch(error) {
      callback({
        status: "error",
        error: error
      })
    }
  })

  socket.on("render/view", async function(data, callback) {
    try {
      const context = await getContext();
      if ("options" in data === false || typeof data.options !== "object") {
        data.options = {};
      }
      const themeActive = core.cache.theme.get("data");
      if (themeActive === null) {
        throw "no active theme found"
      }
      core.engine.frontend.renderView(`content/themes/${themeActive.file.name}/views/${data.path}.hbs`, {...context, ...data.options, ...{
        layout: false
      }}, function(error, html) {
        if (error) {
          throw error
        } else {
          callback({
            status: "success",
            data: html
          })
        }
      })
    } catch(error) {
      callback({
        status: "error",
        error: error
      })
    }
  })


  function getContext() {
    return new Promise(async function(resolve, reject) {
      try {
        const { sessionContext, sessionExpress } = await import("../../routes/frontend/index.js");
        const expressData = sessionExpress[sessionData.session_id];
        let context = {...sessionContext[sessionData.session_id]};
        await route.context.getRequestInformation(context, expressData.req)
        resolve(context)
      } catch(error) {
        reject(`error getting socket context: ${error}`)
      }
    })
  }
    socket.on("render", async function(slug, callback) {
        try {
            const t0 = performance.now();
            const sessionCache = core.cache.session.get(sessionData.session_id);
            if (sessionCache.page === null) {
                throw "no pages available"
            }
            const indexPage = sessionCache.page.findIndex(function(item) {
                return item.slug === slug
            })
            if (indexPage === -1) {
                throw "page not found in session cache"
            }
            const themeActive = core.cache.theme.get("data");
            const pageData = sessionCache.page[indexPage];
            const template = core.engine.frontend._compileTemplate(pageData.html !== null ? pageData.html : "");
            const templateOptions = {
                helpers: {...core.engine.helperBackend, ...core.engine.helperFrontend, ...{
                    partials: await core.engine.frontend.getPartials()
                }}
            }
            const context = {...sessionCache, ...{
                themePath: themeActive.file.path_absolute,
                context: "page"
            }}
            const html = core.engine.frontend._renderTemplate(template, context, templateOptions);
            const executionTime = performance.now() - t0;
            callback({
                status: "success",
                deubg: {
                  time: `${executionTime} ms`
                },
                data: html
            })
            console.log(`[scripts/socket/frontend/render] rendered page '${slug}' within ${executionTime} ms`)
        } catch(error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
  // --------------------------------------------------
  // extensions
  // --------------------------------------------------
  socket.on("extension", async function(data, callback) {
    try {
      const themeActive = core.cache.theme.get("data");
      const cacheSession = core.cache.session.get(sessionData.session_id);
      if (themeActive === null) {
        throw "no active theme found"
      }
      const extensionTheme = await import(`../../content/themes/${themeActive.file.name}/extensions/index.js`);
      const extension = extensionTheme[data.id];
      const extensionData = await database.extension.data.getByCode(data.id);
      let extensionResponse = null;
      const coreContext = {
        // the "core" object will be available for every extension
        member: await getSessionMember(),
        advisor: await getSessionAdvisor(),
        utility: {
          email: {
            connection: email.connection,
            mailbox: async function() {
              return await database.mailbox.all.get()
            }
          },
          engine: core.engine.frontend,
          context: async function() {
            return await getContext()
          },
          store: {
            get: async function() {
              const extensionData2 = await database.extension.data.get(extensionData.uuid);
              return extensionData2.data
            },
            update: async function(data) {
              return await database.extension.data.updateData(extensionData.uuid, data)
            }
          }
        }
      };
      if (extension) {
        if (data.async) {
          extensionResponse = await extension[data.method]("options" in data ? data.options : null, {...coreContext, ...cacheSession})
        } else {
          extensionResponse = extension[data.method]("options" in data ? data.options : null, {...coreContext, ...cacheSession})
        }
      } else {
        throw "extension not found"
      }
      callback({
        status: "success",
        data: extensionResponse
      })
    } catch(error) {
      callback({
        status: "error",
        error: error
      })
    }
  })
}

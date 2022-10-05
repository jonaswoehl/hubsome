import * as database from "../database/index.js";
import * as config from "../../config.js";
import * as email from "../email/index.js";
import * as file from "../file/index.js";
import * as helper from "../helper/index.js";
import * as shared from "../shared/index.js";
import * as engine from "../engine/index.js";
import * as session from "../session/index.js";
import * as route from "../route/index.js";
import * as locale from "../locale/index.js";
import * as extensionDirectory from "../../content/themes/partner.elaskon.de-theme/extensions/index.js";

export default async function(socket, sessionData) {
  // generic function that gets the member data from the member object set in the session data on demand
  function getSessionMember() {
    return new Promise(async function(resolve, reject) {
      try {
        if ("member" in sessionData.data) {
          let member = await database.member.data.get(sessionData.data.member.uuid);
          resolve(member)
        } else {
          resolve(null)
        }
      } catch(error) {
        reject(error)
      }
    })
  }
  function getSessionAdvisor() {
    return new Promise(async function(resolve, reject) {
      try {
        if ("advisor" in sessionData.data) {
          let advisor = await database.advisor.data.get(sessionData.data.advisor.uuid);
          resolve(advisor)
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
        let member = await getSessionMember();
        if (member == null) {
          throw "no session member found"
        }
        resource = "member";
        resourceUuid = member.uuid;
      } catch(error) {
        // to do
      }
      try {
        let advisor = await getSessionAdvisor();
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
  socket.on("cart/article/add", async function(data) {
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
      socket.emit("cart/article/add", {
        status: "success"
      })
    } catch(error) {
      socket.emit("cart/article/add", {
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
      if (sessionCart == null) {
        throw "no session cart found"
      }
      await database.cartHasResource.article.removeArticle(sessionCart.uuid, data.article_uuid);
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
  // chats
  // --------------------------------------------------
  socket.on("chat/create", async function(data) {
    try {
      const sessionResource = await getSessionResource();
      await database.chat.data.create(null, sessionResource.resource, sessionResource.uuid);
      socket.emit("chat/create", {
        status: "success"
      })
    } catch(error) {
      socket.emit("chat/create", {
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
      await database.inquiry.data.create({
        uuid: uuid,
        title: data.title,
        message: data.message,
        status: "open",
        active: true,
        sender: {
          resource: sessionResource.resource,
          uuid: sessionResource.uuid
        }
      });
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

  socket.on("inquiry/reply", async function(data) {
    try {
      let resource;
      const member = await getSessionMember();
      resource = member;
      if (member == null) {
        const advisor = await getSessionAdvisor();
        resource = advisor;
      }
      if (resource == null) {
        throw "no resource found in session"
      }
      await database.inquiry.data.updateConversation({
        type: member !== null ? "request" : "response",
        resource: member !== null ? "member" : "advisor",
        resource_uuid: resource.uuid,
        inquiry_uuid: data.inquiry_uuid,
        message: data.message
      })
      socket.emit("inquiry/reply", {
        status: "success"
      })
    } catch(error) {
      socket.emit("inquiry/reply", {
        status: "error",
        error: error
      })
    }
  })

  // --------------------------------------------------
  // search
  // --------------------------------------------------
  socket.on("search/index", async function(data) {
    try {
      let context = {};
      const member = await getSessionMember();
      const req = await getReq();
      if (req.session.member !== null) {
        await route.context.getMember(member.uuid, context, req, {
          file: {
            all: true
          }
        });
      } else {
        const advisor = await getSessionAdvisor();
        if (advisor !== null) {
          await route.context.getAdvisor(advisor.uuid, context, req, {
            file: {
              all: true
            }
          })
        }
      }
      socket.emit("search/index", {
        status: "success",
        data: {
          request: {
            locale: await locale.request.getCurrent(req)
          },
          index: context
        }
      })
    } catch(error) {
      socket.emit("search/index", {
        status: "error",
        error: error
      })
    }
  })


  function getContext(context) {
    return new Promise(async function(resolve, reject) {
      const member = await getSessionMember();
      const advisor = await getSessionAdvisor();
      const req = await getReq();
      if (typeof context == "undefined") {
        context = {}
      }
      await route.context.getPublic(context, req);
      if (member !== null) {
        await route.context.getMember(member.uuid, context, req)
      }
      if (advisor !== null) {
        await route.context.getAdvisor(advisor.uuid, context, req)
      }
      resolve(context)
    })
  }
  // --------------------------------------------------
  // extensions
  // --------------------------------------------------
  socket.on("extension", async function(data) {
    try {
      const extension = extensionDirectory[data.id];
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
          engine: engine.frontend(),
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
          extensionResponse = await extension[data.method]("options" in data ? data.options : null, coreContext)
        } else {
          extensionResponse = extension[data.method]("options" in data ? data.options : null, coreContext)
        }
      } else {
        throw "extension not found"
      }
      socket.emit(`extension/${data.id}/${data.method}`, {
        status: "success",
        data: extensionResponse
      })
    } catch(error) {
      socket.emit(`extension/${data.id}/${data.method}`, {
        status: "error",
        error: error
      })
    }
  })
}

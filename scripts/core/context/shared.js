import * as locale from "../../locale/index.js";
import * as email from "../../email/index.js";
import * as config from "../../../config.js";
import * as database from "../../database/index.js";
import hook from "../../hook/index.js";
import * as session from "../../session/index.js";
import * as core from "../../core/index.js";

/**
 * sets a permanent (even after server restart) session value directly in the session database object
 * @param {import("@hubsome/types").SessionId | null} sessionId
 * @param {import("@hubsome/types").Environment} target
 * @returns {Promise<import("@hubsome/types").ContextShared>}
 */
async function get(sessionId, target) {
    try {
        const apiContext = {};
        const regex = /api\/route\//gm;
        for (const key in hook) {
            if (regex.test(key) && key !== "api/route/registered") {
                apiContext[key.replace(regex, "")] = hook[key];
            }
        }
        const engine = await import("../engine/index.js");
        return {
            /**
             *
             * @param {string} route
             * @param {object} query
             * @param {import("@hubsome/types").HTTPMethod} [method]
             * @returns
             */
            api: function (route, query, method) {
                if (route in apiContext) {
                    return apiContext[route](sessionId, query);
                }
                const [endpoint, action] = route.split("/");
                return hook["api/route/registered"](
                    sessionId,
                    endpoint,
                    action,
                    query,
                    method?.toLowerCase(),
                    false
                );
            },
            core: config,
            database: {
                initialize: database.setup.initialize
            },
            email: {
                send: email.send
            },
            engine: engine[target],
            locale: {
                localize: locale.localize.resource,
                isSupported: locale.request.isLocaleSupported
            },
            hook,
            session: sessionId
                ? {
                      id: sessionId,
                      getIssuer: function () {
                          return session.registry.getIssuer(sessionId, target);
                      },
                      getIssuerConfig: async function () {
                          const issuer = session.registry.getIssuer(
                              sessionId,
                              target
                          );
                          switch (target) {
                              case "frontend": {
                                  const config = await database[
                                      issuer.resource
                                  ].config.getCustom(issuer.uuid);
                                  return config;
                              }
                              case "backend": {
                                  const config = await database.user.config.get(
                                      issuer.uuid
                                  );
                                  return config;
                              }
                          }
                      },
                      setIssuerConfig: async function (config) {
                          const issuer = session.registry.getIssuer(
                              sessionId,
                              target
                          );
                          switch (target) {
                              case "frontend": {
                                  const cacheSession = core.cache.session.get(
                                      sessionId,
                                      "frontend",
                                      false
                                  );
                                  if (
                                      !cacheSession.session[issuer.resource]
                                          .config
                                  ) {
                                      await this.resetIssuerConfig();
                                  }
                                  await database[
                                      issuer.resource
                                  ].config.updateCustom(config, issuer.uuid);
                                  cacheSession.session[
                                      issuer.resource
                                  ].config.custom = config;
                                  cacheSession.session.issuer[
                                      "frontend"
                                  ].config.custom = config;
                                  break;
                              }
                              case "backend": {
                                  await database.user.config.update(
                                      issuer.uuid,
                                      config
                                  );
                                  const cacheSession = core.cache.session.get(
                                      sessionId,
                                      "backend",
                                      false
                                  );
                                  cacheSession.session.user.config = config;
                                  cacheSession.session.issuer[
                                      "backend"
                                  ].config = config;
                                  break;
                              }
                          }
                      },
                      resetIssuerConfig: async function () {
                          const issuer = session.registry.getIssuer(
                              sessionId,
                              target
                          );
                          await database[issuer.resource].config.resetCustom(
                              issuer.uuid
                          );
                          const cacheSession = core.cache.session.get(
                              sessionId,
                              "frontend",
                              false
                          );
                          const configUpdated = await database[
                              issuer.resource
                          ].config.get(issuer.uuid);
                          cacheSession.session[issuer.resource].config =
                              configUpdated;
                          cacheSession.session.issuer[target].config =
                              configUpdated;
                      },
                      setLocale: async function (localeRequested) {
                          if (
                              locale.request.isLocaleSupported(
                                  localeRequested
                              ) === false
                          ) {
                              throw `locale ${localeRequested} is not supported`;
                          }
                          const sessionData =
                              await database.session.data.getBySessionId(
                                  sessionId
                              );
                          sessionData.data.locale = localeRequested;
                          await database.session.data.updateData(
                              sessionId,
                              sessionData.data
                          );
                          await core.cache.session.rebuild(target, sessionId, {
                              locale: localeRequested
                          });
                          return true;
                      },
                      setValue: async function (namespace, data) {
                          const sessionData =
                              await database.session.data.getBySessionId(
                                  sessionId
                              );
                          sessionData.data[namespace] = data;
                          await database.session.data.updateData(
                              sessionId,
                              sessionData.data
                          );
                          await core.cache.session.rebuild(target, sessionId);
                          return true;
                      }
                  }
                : null
        };
    } catch (error) {
        throw error;
    }
}

export { get };

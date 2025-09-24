import type {
    ContextShared,
    ContextSharedBoot,
    HTTPMethod,
    SessionId,
    SessionIssuer,
    SessionIssuerBackend,
    SessionIssuerFrontend,
    SessionIssuerResourceFrontend,
    User,
    UserConfig
} from "@types";

import locale from "@src/scripts/locale/index.js";
import * as email from "@src/scripts/email/index.js";
import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import session from "@src/scripts/session/index.js";
import core from "@src/scripts/core/index.js";

/**
 * sets a permanent (even after server restart) session value directly in the session database object
 */
export async function get(
    sessionId: null,
    target: "frontend"
): Promise<ContextSharedBoot>;
export async function get(
    sessionId: SessionId,
    target: "frontend" | "backend"
): Promise<ContextShared>;
export async function get(
    sessionId: SessionId | null,
    target: "frontend" | "backend"
): Promise<ContextSharedBoot | ContextShared> {
    const apiContext: Record<string, any> = {};
    const regex = /api\/route\//gm;
    const keys = Object.keys(hook) as (keyof typeof hook)[];
    for (const key of keys) {
        if (regex.test(key) && key !== "api/route/registered") {
            apiContext[key.replace(regex, "")] = hook[key];
        }
    }
    const engine = await import("../engine/index.js");
    return {
        api: {
            execute: function (
                route: string,
                query: Record<string, any> | null,
                method?: HTTPMethod
            ) {
                if (route in apiContext) {
                    return apiContext[route](sessionId, query);
                }
                const [endpoint, action] = route.split("/");
                if (!endpoint) {
                    throw "can not determine endpoint";
                }
                if (!action) {
                    throw "can not determine action";
                }
                return hook["api/route/registered"](
                    sessionId,
                    endpoint,
                    action,
                    query,
                    (method ?? "GET").toLowerCase() as HTTPMethod,
                    false
                );
            },
            register: function (resource, method, callback, options) {}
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
                      const issuer = session.registry.getIssuer(
                          sessionId,
                          target
                      );
                      if (!issuer) {
                          throw "can not find session issuer";
                      }
                      return issuer;
                  },
                  getIssuerConfig: async function () {
                      const issuer = session.registry.getIssuer(
                          sessionId,
                          target
                      );
                      if (!issuer) {
                          throw "can not get session issuer";
                      }
                      switch (target) {
                          case "frontend": {
                              const config = await database[
                                  issuer.resource as SessionIssuerFrontend
                              ].config.getCustom(issuer.uuid);
                              if (!config) {
                                  throw "can not get config";
                              }
                              return config;
                          }
                          case "backend": {
                              const config = await database.user.config.get(
                                  issuer.uuid
                              );
                              if (!config) {
                                  throw "can not get config";
                              }
                              return config;
                          }
                      }
                  },
                  setIssuerConfig: async function (config) {
                      const issuer = session.registry.getIssuer(
                          sessionId,
                          target
                      );
                      if (!issuer) {
                          throw "can not get session issuer";
                      }
                      switch (target) {
                          case "frontend": {
                              const cacheSession = core.cache.session.get(
                                  sessionId,
                                  "frontend",
                                  false
                              );
                              if (!cacheSession) {
                                  throw `can not get session cache for session ${sessionId}`;
                              }
                              if (
                                  !cacheSession.session[issuer.resource]?.config
                              ) {
                                  await this.resetIssuerConfig();
                              }
                              await database[
                                  issuer.resource as SessionIssuerFrontend
                              ].config.updateCustom(config, issuer.uuid);

                              const sessionObject =
                                  cacheSession.session[
                                      issuer.resource as SessionIssuerFrontend
                                  ];
                              if (sessionObject?.config.custom) {
                                  sessionObject.config.custom = config;
                              }
                              if (cacheSession.session.issuer?.frontend) {
                                  cacheSession.session.issuer.frontend.config.custom =
                                      config;
                              }
                              break;
                          }
                          case "backend": {
                              await database.user.config.update(
                                  issuer.uuid,
                                  config as UserConfig
                              );
                              const cacheSession = core.cache.session.get(
                                  sessionId,
                                  "backend",
                                  false
                              );
                              if (!cacheSession?.session.user) {
                                  throw "no user object found in session";
                              }
                              cacheSession.session.user.config =
                                  config as UserConfig;
                              if (
                                  !cacheSession.session.issuer?.backend ||
                                  cacheSession.session.issuer.backend
                                      .resource === "setup"
                              ) {
                                  throw "no user object found as session issuer";
                              }
                              (
                                  cacheSession.session.issuer["backend"] as User
                              ).config = config as UserConfig;
                              break;
                          }
                      }
                  },
                  resetIssuerConfig: async function () {
                      const issuer = session.registry.getIssuer(
                          sessionId,
                          target
                      );
                      if (!issuer) {
                          throw "";
                      }
                      switch (target) {
                          case "backend":
                              await database[
                                  issuer.resource as SessionIssuerBackend
                              ].config.reset(issuer.uuid);
                              break;
                          case "frontend":
                              await database[
                                  issuer.resource as SessionIssuerFrontend
                              ].config.resetCustom(issuer.uuid);
                              break;
                      }
                      const cacheSession = core.cache.session.get(
                          sessionId,
                          "frontend",
                          false
                      );
                      if (!cacheSession) {
                          throw "";
                      }
                      const configUpdated = await database[
                          issuer.resource as
                              | SessionIssuerFrontend
                              | SessionIssuerBackend
                      ].config.get(issuer.uuid);
                      if (!configUpdated) {
                          throw "";
                      }
                      const sessionCacheResource =
                          cacheSession.session[
                              issuer.resource as
                                  | SessionIssuerFrontend
                                  | SessionIssuerBackend
                          ];
                      if (!sessionCacheResource) {
                          throw "";
                      }
                      sessionCacheResource.config = configUpdated;

                      const sessionCacheIssuer =
                          cacheSession.session.issuer?.[target];
                      if (!sessionCacheIssuer) {
                          throw "target session issuer not found.";
                      }
                      if (
                          sessionCacheIssuer.resource === "setup" ||
                          "config" in sessionCacheIssuer === false
                      ) {
                          throw "cannot configure a 'setup' resource.";
                      }
                      sessionCacheIssuer.config = configUpdated;
                  },
                  setLocale: async function (localeRequested) {
                      if (
                          locale.request.isLocaleSupported(localeRequested) ===
                          false
                      ) {
                          throw `locale ${localeRequested} is not supported`;
                      }
                      const sessionData =
                          await database.session.data.getBySessionId(sessionId);
                      if (!sessionData) {
                          throw `can not find session data for session ${sessionId}`;
                      }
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
                          await database.session.data.getBySessionId(sessionId);
                      if (!sessionData) {
                          throw `can not find session data for session ${sessionId}`;
                      }
                      sessionData.data[namespace] = data;
                      await database.session.data.updateData(
                          sessionId,
                          sessionData.data
                      );
                      await core.cache.session.rebuild(target, sessionId);
                      return true;
                  }
              }
            : undefined
    };
}

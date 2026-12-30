import type { HTTPRequest, HTTPResponse, Setting } from "@types";

import express from "express";
const router = express.Router();
import { LATEST_PROTOCOL_VERSION } from "@modelcontextprotocol/sdk/types.js";

import core from "@src/scripts/core/index.js";
import { media } from "@src/scripts/helper/index.js";
import { mcpServerInfo } from "@src/routes/mcp/index.js";

import { getLlmsSummary, isLlmsActive } from "./llms.js";
import { getRootUrl } from "@src/scripts/route/root-url.js";
import { isPrivateActive } from "@src/scripts/session/private.js";

/**
 * the ai catalog of the website - `/.well-known/ai-catalog.json`, see
 * https://github.com/Agent-Card/ai-catalog (spec version 1.0, a draft). it tells ai agents which ai
 * artifacts the website offers:
 *
 * - its `/llms.txt`, if it is offered (setting.core.seo.ai.llms)
 * - the mcp server of hubsome (`/mcp`), only if the backend says so (setting.core.seo.ai.catalog.mcp) -
 *   it names an endpoint that needs an api token, which not every website wants to make known. its
 *   server card is `/.well-known/mcp/server-card.json`
 *
 * switched off in the backend (setting.core.seo.ai.catalog) neither is found
 */

const catalogSpecVersion = "1.0";

/** the media type of a catalog (spec: "Catalogs served over HTTP SHOULD use …") */
const catalogMediaType = "application/ai-catalog+json";

interface AiCatalogEntry {
    identifier: string;
    type: string;
    url: string;
    displayName?: string;
    description?: string;
    tags?: string[];
    version?: string;
}

interface AiCatalog {
    specVersion: string;
    host: {
        displayName: string;
        logoUrl?: string;
    };
    entries: AiCatalogEntry[];
}

function getSetting(): Setting {
    return core.cache.core.get<Setting>("setting");
}

/**
 * the host name of the website, the publisher part of the urns of its entries
 */
function getHostName(setting: Setting): string {
    try {
        return new URL(setting.core.link.root.url).hostname;
    } catch (error) {
        return "localhost";
    }
}

export function isCatalogActive(setting: Setting): boolean {
    return setting.core.seo.ai?.catalog?.active !== false;
}

export function isMcpListed(setting: Setting): boolean {
    return isCatalogActive(setting) && setting.core.seo.ai?.catalog?.mcp === true;
}

/**
 * the catalog of the website
 */
export function getAiCatalog(): AiCatalog {
    const setting = getSetting();
    const rootUrl = getRootUrl();
    const hostName = getHostName(setting);
    const name = setting.core.link.root.name || hostName;
    const entries: AiCatalogEntry[] = [];
    if (isLlmsActive(setting)) {
        const summary = getLlmsSummary(setting);
        entries.push({
            identifier: `urn:air:${hostName}:website:llms-txt`,
            type: "text/markdown",
            url: `${rootUrl}/llms.txt`,
            displayName: `${name} (llms.txt)`,
            ...(summary ? { description: summary } : {}),
            tags: ["llms.txt", "website"]
        });
    }
    if (isMcpListed(setting)) {
        entries.push({
            identifier: `urn:air:${hostName}:mcp:hubsome`,
            type: "application/mcp-server-card+json",
            url: `${rootUrl}/.well-known/mcp/server-card.json`,
            displayName: `${name} (MCP)`,
            description: "Manage the content of the website - pages, posts and custom resources. Requires an API token of the website.",
            tags: ["mcp", "cms"],
            version: mcpServerInfo.version
        });
    }
    const logoUrl = media({ hash: { type: "favicon", size: "m" } });
    return {
        specVersion: catalogSpecVersion,
        host: {
            displayName: name,
            ...(typeof logoUrl === "string" && logoUrl ? { logoUrl: logoUrl.startsWith("http") ? logoUrl : `${rootUrl}${logoUrl}` } : {})
        },
        entries
    };
}

/**
 * the server card of the mcp server of hubsome. server cards are a draft of the model context protocol
 * (SEP-1649 and its successors) that still changes - only the fields every version of it has are set
 */
function getMcpServerCard(setting: Setting) {
    return {
        protocolVersion: LATEST_PROTOCOL_VERSION,
        serverInfo: {
            ...mcpServerInfo,
            title: `${setting.core.link.root.name || getHostName(setting)} (hubsome)`
        },
        transport: {
            type: "streamable-http",
            endpoint: `${getRootUrl()}/mcp`
        },
        capabilities: {
            tools: {}
        },
        authentication: {
            required: true,
            schemes: ["bearer"]
        }
    };
}

/**
 * discovery documents are read by agents of other origins
 */
function setDiscoveryHeaders(res: HTTPResponse, mediaType: string): void {
    res.set("Content-Type", `${mediaType}; charset=utf-8`);
    // private mode set the caching itself, see the routes of the website
    if (isPrivateActive()) {
        return;
    }
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Cache-Control", "public, max-age=3600");
}

router.get("/ai-catalog.json", function (req: HTTPRequest, res: HTTPResponse): void {
    const setting = getSetting();
    if (!isCatalogActive(setting)) {
        res.sendStatus(404);
        return;
    }
    setDiscoveryHeaders(res, catalogMediaType);
    res.status(200).send(JSON.stringify(getAiCatalog(), null, 2));
});

router.get("/mcp/server-card.json", function (req: HTTPRequest, res: HTTPResponse): void {
    const setting = getSetting();
    if (!isMcpListed(setting)) {
        res.sendStatus(404);
        return;
    }
    setDiscoveryHeaders(res, "application/mcp-server-card+json");
    res.status(200).send(JSON.stringify(getMcpServerCard(setting), null, 2));
});

export default router;

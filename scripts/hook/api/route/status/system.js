import os from "os";
import process from "process";
import format from "../../../../helper/format.js";
import * as core from "../../../../core/index.js";
import gitlog from "gitlog";
import * as config from "../../../../../config.js";
import { getTableAllSize } from "../../../../database/setup/utility.js";
import { promises as fs } from "fs";


/**
 *
 * @returns {Promise<import("@hubsome/types").CoreStatusSystem>}
 */
export default async function () {
    /** @type {import("@hubsome/types").Setting} */
    const setting = core.cache.core.get("setting");
    const { rss, heapTotal, heapUsed, external, arrayBuffers } =
        process.memoryUsage();

    const { requestsPerMinute } = await import("../../../../../routes/frontend/index.js");

    /**
     * 
     * @returns {Promise<import("@hubsome/types").CoreStatusSystemInstanceVersion>}
     */
    async function getVersion() {
        const [{ files, hash, abbrevHash, authorDate, subject }] = await gitlog({
            repo: config.app.root,
            number: 1,
            fields: ["hash", "abbrevHash", "authorDate", "subject", "tag"]
        });
        return {
            public: config.app.version,
            hash: {
                full: hash,
                short: abbrevHash
            },
            subject,
            file: files,
            created_at: new Date(authorDate)
        }
    }

    /**
     *
     * @param {number} [interval]
     * @returns {Promise<{user:number,system:number}>}
     */
    async function getCPULoad(interval) {
        if (!interval) {
            interval = 1000;
        }
        return new Promise(function (resolve, reject) {
            const startUsage = process.cpuUsage();
            const startTime = process.hrtime();

            setTimeout(function () {
                const elapsedTime = process.hrtime(startTime);
                const elapsedUsage = process.cpuUsage(startUsage);

                const elapsedTimeMs =
                    elapsedTime[0] * 1000 + elapsedTime[1] / 1e6;
                const userPercent =
                    (elapsedUsage.user / 1000 / elapsedTimeMs) * 100;
                const systemPercent =
                    (elapsedUsage.system / 1000 / elapsedTimeMs) * 100;

                resolve({
                    user: parseFloat(userPercent.toFixed(2)),
                    system: parseFloat(systemPercent.toFixed(2))
                });
            }, interval);
        });
    }

    /** @type {import("@hubsome/types").CoreStatusSystemDataset} */
    class MemoryDataset {
        /**
         * 
         * @param {number} value 
         * @param {string} unit 
         */
        constructor(value, unit) {
            this.value = format("file_size", unit, value, {
                hash: {
                    raw: true
                }
            });
            this.unit = unit;
            this.compiled = format("file_size", unit, value, {})
        }
    }

    /** @type {import("@hubsome/types").CoreStatusSystemDataset} */
    class TimeDataset {
        /**
         * 
         * @param {number} value 
         * @param {string} unit 
         */
        constructor(value, unit) {
            this.value = format("time", unit, value, {
                hash: {
                    raw: true
                }
            });
            this.unit = unit;
            this.compiled = format("time", unit, value, {})
        }
    }

    const databaseTableSize = await getTableAllSize();

    async function getDiskUsage() {
        const { bsize, bavail, bfree, blocks } = await fs.statfs("/");
        return {
            total: blocks * bsize,
            available: bavail * bsize,
            free: bfree * bsize
        }
    }
    const { total: diskTotal, available: diskAvailable, free: diskFree } = await getDiskUsage();

    return {
        cpu: await getCPULoad(),
        database: {
            total: {
                amount: databaseTableSize.reduce(function(previous, current) {
                    return previous + current.amount
                }, 0)
            },
            table: databaseTableSize.map(function(item) {
                return {
                    ...item,
                    size: new MemoryDataset(item.size, "mb")
                }
            })
        },
        host: {
            architecture: os.arch(),
            platform: os.platform(),
            processor: os.cpus(),
            uptime: new TimeDataset(os.uptime() * 1000, "min"),
            node: {
                version: process.versions.node
            }
        },
        instance: {
            name: setting.core.link.root.name,
            url: setting.core.link.root.url,
            backend: {
                namespace: setting.core.link.backend.namespace,
                url: `${setting.core.link.root.url}/${setting.core.link.backend.namespace}`,
            },
            version: await getVersion()
        },
        memory: {
            free: new MemoryDataset(os.freemem(), "mb"),
            total: new MemoryDataset(os.totalmem(), "mb"),
            rss: new MemoryDataset(rss, "mb"),
            heap: {
                total: new MemoryDataset(heapTotal, "mb"),
                used: new MemoryDataset(heapUsed, "mb")
            },
            external: new MemoryDataset(external, "mb"),
            array_buffers: new MemoryDataset(arrayBuffers, "mb")
        },
        server: {
            request: {
                frontend: {
                    per_minute: requestsPerMinute,
                    per_second: parseFloat((requestsPerMinute / 60).toFixed(2))
                }
            }
        },
        storage: {
            total: new MemoryDataset(diskTotal, "mb"),
            free: new MemoryDataset(diskFree, "mb"),
            file: new MemoryDataset(core.cache.core.get("file").reduce(function(previous, /** @type {import("@hubsome/types").File} */ current) {
                return previous + (current.type === "file" ? current.size : 0)
            }, 0), "mb"),
            database: new MemoryDataset(databaseTableSize.reduce(function(previous, current) {
                return previous + current.size
            }, 0), "mb")
        },
        uptime: new TimeDataset(process.uptime() * 1000, "min")
    };
}

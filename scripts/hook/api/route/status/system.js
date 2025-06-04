import os from "os";
import process from "process";
import format from "../../../../helper/format.js";
import * as core from "../../../../core/index.js";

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

    return {
        cpu: await getCPULoad(),
        host: {
            architecture: os.arch(),
            platform: os.platform(),
            uptime: new TimeDataset(os.uptime() * 1000, "min"),
            node: {
                version: process.versions.node
            }
        },
        instance: {
            name: setting.core.link.root.name,
            backend: {
                namespace: setting.core.link.backend.namespace,
                url: `${setting.core.link.root.url}/${setting.core.link.backend.namespace}`,
            }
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
        uptime: new TimeDataset(process.uptime() * 1000, "min")
    };
}

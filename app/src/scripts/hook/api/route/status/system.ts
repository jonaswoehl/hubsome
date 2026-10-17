import type {
    CoreStatusSystem,
    CoreStatusSystemDataset,
    CoreStatusSystemInstanceVersion,
    FileUnit,
    Setting,
    TimeUnit
} from "@src/types/index.js";

import os from "os";
import process from "process";
import gitlog from "gitlog";
import fs from "fs/promises";

import format from "@src/scripts/helper/format.js";
import core from "@src/scripts/core/index.js";
import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";

export default async function (): Promise<CoreStatusSystem> {
    const setting = core.cache.core.get<Setting>("setting");
    const { rss, heapTotal, heapUsed, external, arrayBuffers } =
        process.memoryUsage();

    const { requestsPerMinute } = await import("@src/routes/frontend/index.js");

    async function getVersion(): Promise<CoreStatusSystemInstanceVersion> {
        let log;
        try {
            [log] = await gitlog({
                repo: config.app.root,
                number: 1,
                fields: ["hash", "abbrevHash", "authorDate", "subject", "tag"]
            });
        } catch (error) {
            // no git repository (or no git) where the app runs, e.g. in the docker image
        }
        if (!log) {
            return {
                public: config.app.version,
                hash: null,
                subject: null,
                created_at: null
            };
        }
        return {
            public: config.app.version,
            hash: {
                full: log.hash,
                short: log.abbrevHash
            },
            subject: log.subject,
            created_at: new Date(log.authorDate)
        };
    }

    async function getCPULoad(interval?: number): Promise<{
        user: number;
        system: number;
    }> {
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

    class MemoryDataset implements CoreStatusSystemDataset {
        value: CoreStatusSystemDataset["value"];
        unit: CoreStatusSystemDataset["unit"];
        compiled: CoreStatusSystemDataset["compiled"];
        constructor(value: number, unit: string) {
            this.value = format("file_size", unit as FileUnit, value, {
                hash: {
                    raw: true
                }
            });
            this.unit = unit;
            this.compiled = format("file_size", unit as FileUnit, value);
        }
    }

    class TimeDataset implements CoreStatusSystemDataset {
        value: CoreStatusSystemDataset["value"];
        unit: CoreStatusSystemDataset["unit"];
        compiled: CoreStatusSystemDataset["compiled"];
        constructor(value: number, unit: string) {
            this.value = format("time", unit as TimeUnit, value, {
                hash: {
                    raw: true
                }
            });
            this.unit = unit;
            this.compiled = format("time", unit as TimeUnit, value);
        }
    }

    const databaseTableSize = await database.setup.utility.getTableAllSize();

    async function getDiskUsage() {
        const { bsize, bavail, bfree, blocks } = await fs.statfs("/");
        return {
            total: blocks * bsize,
            available: bavail * bsize,
            free: bfree * bsize
        };
    }
    const {
        total: diskTotal,
        available: diskAvailable,
        free: diskFree
    } = await getDiskUsage();

    return {
        cpu: await getCPULoad(),
        database: {
            total: {
                amount: databaseTableSize.reduce(function (previous, current) {
                    return previous + current.amount;
                }, 0)
            },
            table: databaseTableSize.map(function (item) {
                return {
                    ...item,
                    size: new MemoryDataset(item.size, "mb")
                };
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
                url: `${setting.core.link.root.url}/${setting.core.link.backend.namespace}`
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
            file: new MemoryDataset(
                core.cache.core.get<File>("file")?.reduce(function (
                    previous,
                    current
                ) {
                    return (
                        previous + (current.type === "file" ? current.size : 0)
                    );
                }, 0) ?? 0,
                "mb"
            ),
            database: new MemoryDataset(
                databaseTableSize.reduce(function (previous, current) {
                    return previous + current.size;
                }, 0),
                "mb"
            )
        },
        uptime: new TimeDataset(process.uptime() * 1000, "min")
    };
}

import os from "os";
import process from "process";
import format from "../../../../helper/format.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").CoreStatusSystem>}
 */
export default async function () {
    const { rss, heapTotal, heapUsed, external, arrayBuffers } =
        process.memoryUsage();

    /**
     *
     * @param {number} [interval]
     * @returns {Promise<{user:number,system:number}>}
     */
    async function getCpuLoad(interval) {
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

    return {
        cpu: await getCpuLoad(),
        host: {
            architecture: os.arch(),
            platform: os.platform(),
            uptime: format("time", "min", os.uptime() * 1000, {}),
            node: {
                version: process.versions.node
            }
        },
        memory: {
            free: format("file_size", "mb", os.freemem(), {}),
            total: format("file_size", "mb", os.totalmem(), {}),
            rss: format("file_size", "mb", rss, {}),
            heap: {
                total: format("file_size", "mb", heapTotal, {}),
                used: format("file_size", "mb", heapUsed, {})
            },
            external: format("file_size", "mb", external, {}),
            array_buffers: format("file_size", "mb", arrayBuffers, {})
        },
        uptime: format("time", "min", process.uptime() * 1000, {})
    };
}

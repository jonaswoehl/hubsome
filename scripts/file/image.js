import sharp from "sharp";
import { pdfToPng } from "pdf-to-png-converter";

/**
 *
 * @param {Buffer} buffer
 * @param {number} targetDimension
 * @returns {Promise<Buffer>}
 */
async function createFavicon(buffer, targetDimension) {
    const image = sharp(buffer).resize(targetDimension, targetDimension, {
        fit: sharp.fit.cover
    });
    return await image.toFormat("png").toBuffer();
}

/**
 *
 * @param {Buffer} buffer
 * @param {string} sourceFileType
 * @param {string} targetFileType
 * @returns {Promise<Buffer>}
 */
async function convert(buffer, sourceFileType, targetFileType) {
    try {
        switch (sourceFileType) {
            default:
                return await sharp(buffer, { failOnError: false })
                    .toFormat(targetFileType)
                    .toBuffer();
        }
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {Buffer} buffer
 * @param {string} sourceFileType
 * @param {string} targetFileType
 * @param {number} targetWidth
 * @returns {Promise<Buffer>}
 */
async function resize(buffer, sourceFileType, targetFileType, targetWidth) {
    try {
        let image;
        switch (sourceFileType) {
            case "svg":
                let padding = 40;
                image = sharp(buffer, { failOnError: false })
                    .resize(targetWidth - padding * 2)
                    .extend({
                        top: padding,
                        bottom: padding,
                        left: padding,
                        right: padding,
                        background: {
                            r: 0,
                            g: 0,
                            b: 0,
                            alpha: 0
                        }
                    });
                break;
            case "pdf":
                const pngBuffer = await pdfToPng(buffer, {
                    pagesToProcess: [1]
                });
                image = sharp(pngBuffer[0].content, {
                    failOnError: false
                }).resize(targetWidth);
                break;
            default:
                image = sharp(buffer, { failOnError: false }).resize(
                    targetWidth
                );
                break;
        }
        return await image.toFormat(targetFileType).toBuffer();
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {*} buffer
 */
async function getDimensions(buffer) {
    const image = sharp(buffer);
    const { width, height } = await image.metadata();
    return {
        width,
        height
    };
}

export { createFavicon, resize, convert, getDimensions };

import type { FormatEnum } from "sharp";

import sharp from "sharp";
import { pdfToPng } from "pdf-to-png-converter";

export async function createFavicon(
    buffer: Buffer,
    targetDimension: number
): Promise<Buffer> {
    const image = sharp(buffer).resize(targetDimension, targetDimension, {
        fit: sharp.fit.cover
    });
    return await image.toFormat("png").toBuffer();
}

export async function convert(
    buffer: Buffer,
    sourceFileType: keyof FormatEnum,
    targetFileType: keyof FormatEnum
): Promise<Buffer> {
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

export async function resize(
    buffer: Buffer,
    sourceFileType: keyof FormatEnum,
    targetFileType: keyof FormatEnum,
    targetWidth: number
): Promise<Buffer> {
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
                const pngBuffer = await pdfToPng(buffer as unknown as string, {
                    pagesToProcess: [1]
                });
                if (!pngBuffer?.[0]) {
                    throw "can not find png buffer";
                }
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

export async function getDimensions(buffer: Buffer) {
    const image = sharp(buffer);
    const { width, height } = await image.metadata();
    return {
        width,
        height
    };
}

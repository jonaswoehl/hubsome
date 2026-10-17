import type { FormatEnum } from "sharp";
import type { MediaFormatValid } from "@src/types/index.js";

import sharp from "sharp";
import { pdfToPng } from "pdf-to-png-converter";

/** a file type as hubsome names it - `jpg` included, which sharp knows as `jpeg` only */
type ImageFileType = keyof FormatEnum | MediaFormatValid;

/**
 * the format sharp is asked for - sharp 0.35 dropped `jpg` from its type, while hubsome stores and
 * names jpeg files with that extension
 */
function toSharpFormat(fileType: ImageFileType): keyof FormatEnum {
    return fileType === "jpg" ? "jpeg" : fileType;
}

/**
 * the options every image is read with: a damaged or truncated image is processed as far as possible
 * rather than rejected (`failOnError: false` before sharp 0.35)
 */
const sharpInputOptions = { failOn: "none" } as const;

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
    sourceFileType: ImageFileType,
    targetFileType: ImageFileType
): Promise<Buffer> {
    try {
        switch (sourceFileType) {
            default:
                return await sharp(buffer, sharpInputOptions)
                    .toFormat(toSharpFormat(targetFileType))
                    .toBuffer();
        }
    } catch (error) {
        throw error;
    }
}

export async function resize(
    buffer: Buffer,
    sourceFileType: ImageFileType,
    targetFileType: ImageFileType,
    targetWidth: number
): Promise<Buffer> {
    try {
        let image;
        switch (sourceFileType) {
            case "svg":
                let padding = 40;
                image = sharp(buffer, sharpInputOptions)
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
                image = sharp(pngBuffer[0].content, sharpInputOptions).resize(targetWidth);
                break;
            default:
                image = sharp(buffer, sharpInputOptions).resize(
                    targetWidth
                );
                break;
        }
        return await image.toFormat(toSharpFormat(targetFileType)).toBuffer();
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

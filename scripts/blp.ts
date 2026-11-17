import sharp from 'sharp';

const BLP_JPEG = 0;
const BLP_HEADER_SIZE = 156;

export async function decodeBlp(blp: Buffer) {
    const magic = blp.toString('latin1', 0, 4);
    if (magic !== 'BLP1') {
        throw new Error(`Unsupported texture format ${magic}`);
    }

    const alphaBits = blp.readUInt32LE(8);
    const width = blp.readUInt32LE(12);
    const height = blp.readUInt32LE(16);
    const offset = blp.readUInt32LE(28);
    const size = blp.readUInt32LE(28 + 16 * 4);
    const count = width * height;
    const pixels = Buffer.alloc(count * 4, 255);

    if (blp.readUInt32LE(4) === BLP_JPEG) {
        const headerSize = blp.readUInt32LE(BLP_HEADER_SIZE);
        const jpeg = Buffer.concat([
            blp.subarray(BLP_HEADER_SIZE + 4, BLP_HEADER_SIZE + 4 + headerSize),
            blp.subarray(offset, offset + size),
        ]);
        const { data } = await sharp(jpeg)
            .pipelineColourspace('cmyk')
            .toColourspace('cmyk')
            .raw()
            .toBuffer({ resolveWithObject: true });
        for (let pixel = 0; pixel < count; pixel++) {
            const source = pixel * 4;
            pixels[source] = 255 - data[source + 2]!;
            pixels[source + 1] = 255 - data[source + 1]!;
            pixels[source + 2] = 255 - data[source]!;
            pixels[source + 3] = alphaBits > 0 ? 255 - data[source + 3]! : 255;
        }
    } else {
        for (let pixel = 0; pixel < count; pixel++) {
            const color = BLP_HEADER_SIZE + blp[offset + pixel]! * 4;
            pixels[pixel * 4] = blp[color + 2]!;
            pixels[pixel * 4 + 1] = blp[color + 1]!;
            pixels[pixel * 4 + 2] = blp[color]!;
            pixels[pixel * 4 + 3] = alphaBits === 8 ? blp[offset + count + pixel]! : 255;
        }
    }

    return sharp(pixels, { raw: { width, height, channels: 4 } });
}

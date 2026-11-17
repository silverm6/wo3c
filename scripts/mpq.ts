import { closeSync, openSync, readSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodeAdpcm, decodeHuffman } from './mpq_audio';

const MAGIC = 0x1a51504d;
const HEADER_SIZE = 32;
const EMPTY_BLOCK = 0xffffffff;
const FLAG_IMPLODE = 0x100;
const FLAG_COMPRESS = 0x200;
const FLAG_ENCRYPTED = 0x10000;
const FLAG_FIX_KEY = 0x20000;
const FLAG_SINGLE_UNIT = 0x1000000;
const FLAG_EXISTS = 0x80000000;
const COMPRESSION_HUFFMAN = 0x01;
const COMPRESSION_ZLIB = 0x02;
const COMPRESSION_IMPLODE = 0x08;
const COMPRESSION_ADPCM_MONO = 0x40;
const COMPRESSION_ADPCM_STEREO = 0x80;
const SUPPORTED_COMPRESSION =
    COMPRESSION_HUFFMAN | COMPRESSION_ZLIB | COMPRESSION_IMPLODE | COMPRESSION_ADPCM_MONO | COMPRESSION_ADPCM_STEREO;
const HASH_OFFSET = 0;
const HASH_NAME_A = 1;
const HASH_NAME_B = 2;
const HASH_KEY = 3;

const CRYPT_TABLE = buildCryptTable();

function buildCryptTable() {
    const table = new Uint32Array(0x500);
    let seed = 0x00100001;
    for (let row = 0; row < 0x100; row++) {
        for (let column = 0; column < 5; column++) {
            seed = (seed * 125 + 3) % 0x2aaaab;
            const high = (seed & 0xffff) << 16;
            seed = (seed * 125 + 3) % 0x2aaaab;
            table[row + column * 0x100] = (high | (seed & 0xffff)) >>> 0;
        }
    }

    return table;
}

function hashString(text: string, type: number) {
    let seed1 = 0x7fed7fed;
    let seed2 = 0xeeeeeeee;
    for (const character of text.toUpperCase().replaceAll('/', '\\')) {
        const code = character.charCodeAt(0);
        seed1 = (CRYPT_TABLE[(type << 8) + code]! ^ (seed1 + seed2)) >>> 0;
        seed2 = (code + seed1 + seed2 + (seed2 << 5) + 3) >>> 0;
    }

    return seed1;
}

function decrypt(bytes: Buffer, key: number) {
    let seed = 0xeeeeeeee;
    for (let offset = 0; offset + 4 <= bytes.length; offset += 4) {
        seed = (seed + CRYPT_TABLE[0x400 + (key & 0xff)]!) >>> 0;
        const value = (bytes.readUInt32LE(offset) ^ (key + seed)) >>> 0;
        key = (((~key << 21) + 0x11111111) | (key >>> 11)) >>> 0;
        seed = (value + seed + (seed << 5) + 3) >>> 0;
        bytes.writeUInt32LE(value, offset);
    }
}

interface Huffman {
    counts: number[];
    symbols: number[];
}

function buildHuffman(compact: number[]): Huffman {
    const lengths: number[] = [];
    for (const entry of compact) {
        for (let repeat = (entry >> 4) + 1; repeat > 0; repeat--) {
            lengths.push(entry & 15);
        }
    }

    const counts = Array.from({ length: 14 }, () => 0);
    for (const length of lengths) {
        counts[length]!++;
    }

    const offsets = [0, 0];
    for (let length = 1; length < 13; length++) {
        offsets[length + 1] = offsets[length]! + counts[length]!;
    }

    const symbols: number[] = [];
    lengths.forEach((length, symbol) => {
        if (length > 0) {
            symbols[offsets[length]!++] = symbol;
        }
    });

    return { counts, symbols };
}

const LENGTH_CODE = buildHuffman([2, 35, 36, 53, 38, 23]);
const DISTANCE_CODE = buildHuffman([2, 20, 53, 230, 247, 151, 248]);
const LENGTH_BASE = [3, 2, 4, 5, 6, 7, 8, 9, 10, 12, 16, 24, 40, 72, 136, 264];
const LENGTH_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8];
const END_LENGTH = 519;

function explode(input: Buffer, size: number) {
    const output = Buffer.alloc(size);
    let written = 0;
    let position = 2;
    let bitBuffer = 0;
    let bitCount = 0;

    function bits(need: number) {
        while (bitCount < need) {
            bitBuffer |= input[position++]! << bitCount;
            bitCount += 8;
        }

        const value = bitBuffer & ((1 << need) - 1);
        bitBuffer >>>= need;
        bitCount -= need;

        return value;
    }

    function decode({ counts, symbols }: Huffman) {
        let code = 0;
        let first = 0;
        let index = 0;
        for (let length = 1; length <= 13; length++) {
            code |= bits(1) ^ 1;
            const count = counts[length]!;
            if (code < first + count) {
                return symbols[index + (code - first)]!;
            }

            index += count;
            first = (first + count) << 1;
            code <<= 1;
        }

        throw new Error('Bad implode code');
    }

    if (input[0] !== 0) {
        throw new Error('Imploded data with coded literals is not supported');
    }

    const dictionaryBits = input[1]!;
    while (written < size) {
        if (bits(1) === 0) {
            output[written++] = bits(8);
            continue;
        }

        const symbol = decode(LENGTH_CODE);
        const length = LENGTH_BASE[symbol]! + bits(LENGTH_EXTRA[symbol]!);
        if (length === END_LENGTH) {
            break;
        }

        const lowBits = length === 2 ? 2 : dictionaryBits;
        const distance = ((decode(DISTANCE_CODE) << lowBits) | bits(lowBits)) + 1;
        for (let copied = 0; copied < length && written < size; copied++, written++) {
            output[written] = output[written - distance]!;
        }
    }

    return output;
}

function decompress(sector: Buffer, size: number, flags: number) {
    if (flags & FLAG_IMPLODE) {
        return explode(sector, size);
    }

    const methods = sector[0]!;
    let data = sector.subarray(1);
    if (methods & ~SUPPORTED_COMPRESSION) {
        throw new Error(`Unsupported MPQ compression 0x${methods.toString(16)}`);
    }
    if (methods & COMPRESSION_IMPLODE) {
        data = explode(data, size);
    }
    if (methods & COMPRESSION_ZLIB) {
        data = inflateSync(data);
    }
    if (methods & COMPRESSION_HUFFMAN) {
        data = decodeHuffman(data);
    }
    if (methods & COMPRESSION_ADPCM_STEREO) {
        data = decodeAdpcm(data, 2);
    }
    if (methods & COMPRESSION_ADPCM_MONO) {
        data = decodeAdpcm(data, 1);
    }

    return data;
}

export function openMpq(path: string) {
    const file = openSync(path, 'r');

    function read(offset: number, length: number) {
        const buffer = Buffer.alloc(length);
        readSync(file, buffer, 0, length, offset);

        return buffer;
    }

    function readTable(offset: number, entries: number, name: string) {
        const table = read(offset, entries * 16);
        decrypt(table, hashString(name, HASH_KEY));

        return table;
    }

    const header = read(0, HEADER_SIZE);
    if (header.readUInt32LE(0) !== MAGIC) {
        throw new Error(`${path} is not an MPQ archive`);
    }

    const sectorSize = 512 << header.readUInt16LE(14);
    const hashEntries = header.readUInt32LE(24);
    const hashTable = readTable(header.readUInt32LE(16), hashEntries, '(hash table)');
    const blockTable = readTable(header.readUInt32LE(20), header.readUInt32LE(28), '(block table)');

    function findBlock(name: string) {
        const nameA = hashString(name, HASH_NAME_A);
        const nameB = hashString(name, HASH_NAME_B);
        const start = hashString(name, HASH_OFFSET) % hashEntries;
        for (let probe = 0; probe < hashEntries; probe++) {
            const entry = ((start + probe) % hashEntries) * 16;
            const block = hashTable.readUInt32LE(entry + 12);
            if (block === EMPTY_BLOCK) {
                return undefined;
            }
            if (hashTable.readUInt32LE(entry) === nameA && hashTable.readUInt32LE(entry + 4) === nameB) {
                return block * 16;
            }
        }

        return undefined;
    }

    function extract(name: string) {
        const block = findBlock(name);
        if (block === undefined || block + 16 > blockTable.length) {
            return undefined;
        }

        const offset = blockTable.readUInt32LE(block);
        const packedSize = blockTable.readUInt32LE(block + 4);
        const size = blockTable.readUInt32LE(block + 8);
        const flags = blockTable.readUInt32LE(block + 12);
        if (!(flags & FLAG_EXISTS)) {
            return undefined;
        }

        const packed = (flags & (FLAG_IMPLODE | FLAG_COMPRESS)) !== 0;
        const encrypted = (flags & FLAG_ENCRYPTED) !== 0;
        let key = hashString(name.slice(name.lastIndexOf('\\') + 1), HASH_KEY);
        if (flags & FLAG_FIX_KEY) {
            key = ((key + offset) ^ size) >>> 0;
        }

        const data = read(offset, packedSize);
        if (flags & FLAG_SINGLE_UNIT) {
            if (encrypted) {
                decrypt(data, key);
            }

            return packed && packedSize < size ? decompress(data, size, flags) : data;
        }

        const sectors = Math.ceil(size / sectorSize);
        if (!packed) {
            for (let sector = 0; sector < (encrypted ? sectors : 0); sector++) {
                decrypt(data.subarray(sector * sectorSize, (sector + 1) * sectorSize), key + sector);
            }

            return data;
        }

        const offsets = data.subarray(0, (sectors + 1) * 4);
        if (encrypted) {
            decrypt(offsets, key - 1);
        }

        const parts: Buffer[] = [];
        for (let sector = 0; sector < sectors; sector++) {
            const part = data.subarray(offsets.readUInt32LE(sector * 4), offsets.readUInt32LE(sector * 4 + 4));
            const expected = Math.min(sectorSize, size - sector * sectorSize);
            if (encrypted) {
                decrypt(part, key + sector);
            }

            parts.push(part.length < expected ? decompress(part, expected, flags) : part);
        }

        return Buffer.concat(parts);
    }

    return { extract, close: () => closeSync(file) };
}

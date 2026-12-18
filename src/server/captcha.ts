import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { getDb } from './db';

const CAPTCHA_WIDTH = 120;
const CAPTCHA_HEIGHT = 40;
const CAPTCHA_LENGTH = 4;
const CAPTCHA_TTL_MS = 5 * 60 * 1000;

const DIGITS: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
};

const DIGIT_COLORS: Array<[number, number, number]> = [
  [29, 78, 216],
  [15, 118, 110],
  [180, 83, 9],
  [124, 58, 237],
  [190, 18, 60],
];

type Rgb = [number, number, number];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let value = n;
    for (let k = 0; k < 8; k += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[n] = value >>> 0;
  }
  return table;
})();

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width: number, height: number, pixels: Uint8Array): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const scanline = 1 + width * 3;
  const raw = Buffer.alloc(height * scanline);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * scanline;
    raw[rowStart] = 0;
    for (let x = 0; x < width * 3; x += 1) {
      raw[rowStart + 1 + x] = pixels[y * width * 3 + x];
    }
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function setPixel(pixels: Uint8Array, x: number, y: number, color: Rgb): void {
  if (x < 0 || y < 0 || x >= CAPTCHA_WIDTH || y >= CAPTCHA_HEIGHT) return;
  const index = (y * CAPTCHA_WIDTH + x) * 3;
  pixels[index] = color[0];
  pixels[index + 1] = color[1];
  pixels[index + 2] = color[2];
}

function fillRect(
  pixels: Uint8Array,
  x: number,
  y: number,
  width: number,
  height: number,
  color: Rgb,
): void {
  for (let dy = 0; dy < height; dy += 1) {
    for (let dx = 0; dx < width; dx += 1) {
      setPixel(pixels, x + dx, y + dy, color);
    }
  }
}

function drawLine(
  pixels: Uint8Array,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: Rgb,
): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i += 1) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    setPixel(pixels, x, y, color);
  }
}

function jitter(radius: number): number {
  return crypto.randomInt(0, radius * 2 + 1) - radius;
}

function generateCaptchaCode(): string {
  return Array.from({ length: CAPTCHA_LENGTH }, () => String(crypto.randomInt(0, 10))).join('');
}

function renderCaptchaImage(code: string): string {
  const pixels = new Uint8Array(CAPTCHA_WIDTH * CAPTCHA_HEIGHT * 3);
  const background: Rgb = [248, 250, 252];
  for (let i = 0; i < pixels.length; i += 3) {
    pixels[i] = background[0];
    pixels[i + 1] = background[1];
    pixels[i + 2] = background[2];
  }

  const noiseColors: Rgb[] = [
    [148, 163, 184],
    [100, 116, 139],
    [125, 211, 252],
  ];
  for (let i = 0; i < 4; i += 1) {
    const color = noiseColors[crypto.randomInt(0, noiseColors.length)];
    drawLine(
      pixels,
      crypto.randomInt(0, CAPTCHA_WIDTH / 2),
      crypto.randomInt(0, CAPTCHA_HEIGHT),
      crypto.randomInt(CAPTCHA_WIDTH / 2, CAPTCHA_WIDTH),
      crypto.randomInt(0, CAPTCHA_HEIGHT),
      color,
    );
  }
  for (let i = 0; i < 45; i += 1) {
    setPixel(
      pixels,
      crypto.randomInt(0, CAPTCHA_WIDTH),
      crypto.randomInt(0, CAPTCHA_HEIGHT),
      noiseColors[crypto.randomInt(0, noiseColors.length)],
    );
  }

  const scale = 3;
  [...code].forEach((digit, index) => {
    const rows = DIGITS[digit];
    if (!rows) return;
    const originX = 13 + index * 25 + jitter(2);
    const originY = 9 + jitter(3);
    const color = DIGIT_COLORS[crypto.randomInt(0, DIGIT_COLORS.length)];
    const slant = crypto.randomInt(-1, 2);
    rows.forEach((row, rowIndex) => {
      [...row].forEach((cell, colIndex) => {
        if (cell !== '1') return;
        const x = originX + colIndex * scale + Math.floor((rowIndex * slant) / 2);
        const y = originY + rowIndex * scale;
        fillRect(pixels, x, y, scale, scale, color);
      });
    });
  });

  const png = encodePng(CAPTCHA_WIDTH, CAPTCHA_HEIGHT, pixels);
  return `data:image/png;base64,${png.toString('base64')}`;
}

function captchaAnswerHash(id: string, answer: string): string {
  return crypto.createHash('sha256').update(`${id}:${answer.trim().toUpperCase()}`).digest('hex');
}

export interface CaptchaChallenge {
  id: string;
  image: string;
  expiresInSeconds: number;
}

export function issueCaptchaChallenge(answerOverride?: string): CaptchaChallenge {
  const code = (answerOverride ?? generateCaptchaCode()).trim().toUpperCase();
  if (!/^[0-9]{4}$/.test(code)) {
    throw new Error('CAPTCHA_ANSWER_MUST_BE_4_DIGITS');
  }
  const id = crypto.randomBytes(16).toString('hex');
  const now = Date.now();
  const expiresAt = now + CAPTCHA_TTL_MS;
  const db = getDb();
  db.prepare('DELETE FROM captcha_challenges WHERE expires_at <= ?').run(now);
  db.prepare(
    'INSERT INTO captcha_challenges (id, answer_hash, expires_at, created_at) VALUES (?, ?, ?, ?)',
  ).run(id, captchaAnswerHash(id, code), expiresAt, now);
  return {
    id,
    image: renderCaptchaImage(code),
    expiresInSeconds: Math.floor(CAPTCHA_TTL_MS / 1000),
  };
}

export function verifyCaptchaChallenge(id: string, answer: string): boolean {
  const normalizedId = id.trim();
  const normalizedAnswer = answer.trim().toUpperCase();
  if (!normalizedId || normalizedId.length > 64 || !normalizedAnswer || normalizedAnswer.length > 12) {
    return false;
  }
  const db = getDb();
  const row = db
    .prepare('SELECT answer_hash, expires_at FROM captcha_challenges WHERE id = ?')
    .get(normalizedId) as { answer_hash: string; expires_at: number } | undefined;
  if (!row) return false;
  db.prepare('DELETE FROM captcha_challenges WHERE id = ?').run(normalizedId);
  if (row.expires_at <= Date.now()) return false;
  const expected = Buffer.from(row.answer_hash, 'hex');
  const actual = Buffer.from(captchaAnswerHash(normalizedId, normalizedAnswer), 'hex');
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

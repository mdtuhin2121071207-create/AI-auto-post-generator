import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCopyrightFreeAltText,
  buildCopyrightFreeSlug,
  processPhotoAiCleanRequest,
  stripImageMetadata,
  testGeminiConnection,
} from './photoAiService.ts';

test('stripImageMetadata strips EXIF (APP1) and COM metadata segments from JPEG while keeping image data', () => {
  // Build minimal synthetic JPEG: SOI + APP1 (EXIF) + COM + SOS + image bytes + EOI
  const soi = Buffer.from([0xff, 0xd8]);
  const app1Payload = Buffer.from('Exif\0\0Copyright MobileDokan');
  const app1 = Buffer.concat([
    Buffer.from([0xff, 0xe1]),
    Buffer.from([(app1Payload.length + 2) >> 8, (app1Payload.length + 2) & 0xff]),
    app1Payload,
  ]);
  const comPayload = Buffer.from('Source Website Watermark Note');
  const com = Buffer.concat([
    Buffer.from([0xff, 0xfe]),
    Buffer.from([(comPayload.length + 2) >> 8, (comPayload.length + 2) & 0xff]),
    comPayload,
  ]);
  const sosAndPixels = Buffer.from([0xff, 0xda, 0x00, 0x04, 0x11, 0x22, 0x33, 0xff, 0xd9]);

  const input = Buffer.concat([soi, app1, com, sosAndPixels]);
  const result = stripImageMetadata(input, 'image/jpeg');

  assert.equal(result.format, 'jpeg');
  assert.equal(result.removedChunks, 2);
  assert.equal(result.buffer.includes(Buffer.from('MobileDokan')), false);
  assert.equal(result.buffer.includes(Buffer.from('Watermark')), false);
  assert.deepEqual(result.buffer, Buffer.concat([soi, sosAndPixels]));
});

test('stripImageMetadata strips tEXt and eXIf chunks from PNG while preserving IHDR/IDAT/IEND', () => {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const makeChunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    return Buffer.concat([len, Buffer.from(type, 'ascii'), data, Buffer.alloc(4)]);
  };

  const ihdr = makeChunk('IHDR', Buffer.alloc(13));
  const textChunk = makeChunk('tEXt', Buffer.from('Copyright\0GSMArena 2026'));
  const idat = makeChunk('IDAT', Buffer.from([1, 2, 3, 4]));
  const iend = makeChunk('IEND', Buffer.alloc(0));

  const png = Buffer.concat([sig, ihdr, textChunk, idat, iend]);
  const result = stripImageMetadata(png, 'image/png');

  assert.equal(result.format, 'png');
  assert.equal(result.removedChunks, 1);
  assert.equal(result.buffer.includes(Buffer.from('GSMArena')), false);
  assert.deepEqual(result.buffer, Buffer.concat([sig, ihdr, idat, iend]));
});

test('stripImageMetadata strips EXIF and XMP chunks from WebP and updates RIFF size', () => {
  const makeChunk = (fourcc: string, data: Buffer) => {
    const size = Buffer.alloc(4);
    size.writeUInt32LE(data.length, 0);
    const pad = data.length % 2 === 1 ? Buffer.from([0]) : Buffer.alloc(0);
    return Buffer.concat([Buffer.from(fourcc, 'ascii'), size, data, pad]);
  };
  const vp8 = makeChunk('VP8 ', Buffer.from([0xaa, 0xbb, 0xcc, 0xdd]));
  const exif = makeChunk('EXIF', Buffer.from('Copyright SourceSite'));
  const body = Buffer.concat([vp8, exif]);
  const header = Buffer.alloc(12);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(4 + body.length, 4);
  header.write('WEBP', 8, 'ascii');

  const result = stripImageMetadata(Buffer.concat([header, body]), 'image/webp');
  assert.equal(result.format, 'webp');
  assert.equal(result.removedChunks, 1);
  assert.equal(result.buffer.includes(Buffer.from('SourceSite')), false);
  assert.equal(result.buffer.readUInt32LE(4), 4 + vp8.length);
});

test('buildCopyrightFreeAltText and buildCopyrightFreeSlug remove source website branding', () => {
  const alt = buildCopyrightFreeAltText(
    'Apple iPhone 18 Pro Max - MobileDokan',
    'Desert Titanium Official Photo GSMArena',
    0
  );
  assert.equal(/mobiledokan|gsmarena/i.test(alt), false);
  assert.equal(alt.includes('Apple iPhone 18 Pro Max'), true);
  assert.equal(alt.includes('Desert Titanium'), true);

  const slug = buildCopyrightFreeSlug('Xiaomi Redmi Note 15 MobileDokan', 1);
  assert.equal(slug, 'xiaomi-redmi-note-15-studio-2.webp');
});

test('processPhotoAiCleanRequest blocks SSRF URLs and supports testMode', async () => {
  const blocked = await processPhotoAiCleanRequest(
    { imageUrl: 'http://127.0.0.1/secret.jpg', phoneName: 'Test Phone' },
    'test-ssrf-ip'
  );
  assert.equal(blocked.status, 400);

  const testResp = await processPhotoAiCleanRequest(
    { testMode: true, phoneName: 'Apple iPhone 18 Pro Max' },
    'test-ok-ip'
  );
  assert.equal(testResp.status, 200);
  assert.equal(testResp.body.ok, true);
  assert.equal(String(testResp.body.dataUrl).startsWith('data:image/svg+xml;base64,'), true);
});

test('testGeminiConnection succeeds cleanly in auto-fallback mode without Gemini key', async () => {
  const resp = await testGeminiConnection('auto-fallback', 'test-fallback-ip');
  assert.equal(resp.status, 200);
  assert.equal(resp.body.ok, true);
  assert.equal(resp.body.mode, 'no-gemini-auto');
});

import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import service from '../services/imageValidationService.js';

const { processDocumentImage, MAX_BYTES } = service;
const image = (width = 32, height = 24) => sharp({ create: { width, height, channels: 3, background: '#ffffff' } });

describe('Academic document images', () => {
  it.each(['jpeg','png','webp'])('decodes and re-encodes %s', async format => {
    const input = await image().toFormat(format).toBuffer();
    const result = await processDocumentImage(input, 'image/' + format);
    expect(result.mimeType).toBe('image/' + format);
    expect(result.sizeBytes).toBe(result.buffer.length);
    expect(result.width).toBe(32);
    expect(result.height).toBe(24);
    expect((await sharp(result.buffer).metadata()).format).toBe(format);
  });
  it('strips EXIF and applies orientation', async () => {
    const input = await image().jpeg().withMetadata({ orientation: 6 }).toBuffer();
    const result = await processDocumentImage(input, 'image/jpeg');
    const metadata = await sharp(result.buffer).metadata();
    expect(metadata.exif).toBeUndefined();
    expect(metadata.width).toBe(24);
    expect(metadata.height).toBe(32);
  });
  it.each([null, 'text', Buffer.alloc(0), Buffer.alloc(MAX_BYTES + 1)])('rejects invalid input', async input => {
    await expect(processDocumentImage(input,'image/png')).rejects.toMatchObject({code:'VALIDATION_FAILED'});
  });
  it('rejects MIME mismatch', async () => {
    await expect(processDocumentImage(await image().png().toBuffer(),'image/jpeg')).rejects.toMatchObject({code:'VALIDATION_FAILED'});
  });
  it('rejects fake JPEG signature', async () => {
    await expect(processDocumentImage(Buffer.from([255,216,255,0,0]),'image/jpeg')).rejects.toMatchObject({code:'VALIDATION_FAILED'});
  });
  it('rejects unsupported GIF', async () => {
    await expect(processDocumentImage(await image().gif().toBuffer(),'image/gif')).rejects.toMatchObject({code:'VALIDATION_FAILED'});
  });
  it('rejects truncated JPEG', async () => {
    const input = await image().jpeg().toBuffer();
    await expect(processDocumentImage(input.subarray(0, Math.floor(input.length/2)),'image/jpeg')).rejects.toMatchObject({code:'VALIDATION_FAILED'});
  });
  it('rejects excessive width', async () => {
    await expect(processDocumentImage(await image(6001,1).png().toBuffer(),'image/png')).rejects.toMatchObject({code:'VALIDATION_FAILED'});
  });
  it('rejects excessive pixel count', async () => {
    await expect(processDocumentImage(await image(5000,4001).png().toBuffer(),'image/png')).rejects.toMatchObject({code:'VALIDATION_FAILED'});
  });
});

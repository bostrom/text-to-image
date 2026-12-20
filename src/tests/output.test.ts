import sizeOf from 'image-size';
import { createCanvas } from 'canvas';
import { generate, generateBuffer, generateBufferSync, generateSync } from '..';
import bubbleTail from '../extensions/bubbleTail';
import { readImageData, uriToBuf } from './helpers/readImageData';

const text = 'Lorem ipsum dolor sit amet.';
const isJpeg = (buffer: Buffer) =>
  buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));

describe('image output', () => {
  it('should return the same png from generateBuffer as generate', async () => {
    const buffer = await generateBuffer(text);

    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.equals(uriToBuf(await generate(text)))).toBe(true);
  });

  it('should return the same png from generateBufferSync as generateSync', () => {
    const buffer = generateBufferSync(text);

    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.equals(uriToBuf(generateSync(text)))).toBe(true);
  });

  it('should support the jpeg format', async () => {
    const uri = await generate(text, { format: 'jpeg' });
    const uriSync = generateSync(text, { format: 'jpeg' });

    expect(uri).toMatch(/^data:image\/jpeg;base64,/);
    expect(uriSync).toMatch(/^data:image\/jpeg;base64,/);
    expect(isJpeg(uriToBuf(uri))).toBe(true);
    expect(isJpeg(await generateBuffer(text, { format: 'jpeg' }))).toBe(true);
    expect(isJpeg(generateBufferSync(text, { format: 'jpeg' }))).toBe(true);
  });

  it('should use the jpeg quality', async () => {
    const low = await generateBuffer(text, { format: 'jpeg', quality: 0.1 });
    const high = await generateBuffer(text, { format: 'jpeg', quality: 1 });
    const lowSync = generateBufferSync(text, { format: 'jpeg', quality: 0.1 });
    const highSync = generateBufferSync(text, { format: 'jpeg', quality: 1 });

    expect(low.length).toBeLessThan(high.length);
    expect(lowSync.length).toBeLessThan(highSync.length);
  });

  it('should scale the image', async () => {
    const normal = sizeOf(await generateBuffer(text));
    const scaled = sizeOf(await generateBuffer(text, { scale: 2 }));

    expect(scaled.width).toBe(normal.width * 2);
    expect(scaled.height).toBe(normal.height * 2);
  });

  it('should keep the layout when scaling', async () => {
    const options = { maxWidth: 200, customHeight: 100, margin: 0 };
    const normal = await readImageData(await generateBuffer(text, options));
    const scaled = await readImageData(
      await generateBuffer(text, { ...options, scale: 2 }),
    );
    const isWhiteRow = (
      { width, frames: [{ data }] }: typeof normal,
      row: number,
    ) =>
      data
        .slice(row * width * 4, (row + 1) * width * 4)
        .every((value) => value === 255);

    const firstTextRow = (image: typeof normal) =>
      Array.from({ length: image.height }, (_, row) => row).find(
        (row) => !isWhiteRow(image, row),
      );

    const normalRow = firstTextRow(normal) ?? 0;
    const scaledRow = firstTextRow(scaled) ?? 0;
    expect(normalRow).toBeGreaterThan(0);
    expect(Math.abs(scaledRow - normalRow * 2)).toBeLessThanOrEqual(1);
  });

  it('should scale the bubble tail', async () => {
    const extensions = [bubbleTail({ width: 30, height: 20 })];
    const normal = sizeOf(await generateBuffer(text, { extensions }));
    const scaled = sizeOf(await generateBuffer(text, { extensions, scale: 2 }));

    expect(scaled.height).toBe(normal.height * 2);
  });

  it('should reject if the image cannot be encoded', async () => {
    await expect(
      generateBuffer(text, { extensions: [() => createCanvas(0, 0)] }),
    ).rejects.toThrow();
  });
});

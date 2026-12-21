import path from 'path';
import { SKRSContext2D } from '@napi-rs/canvas';
import { generate, generateBufferSync, generateSync, ImageFormat } from '..';
import { wrapText } from '../wrapText';

describe('robustness', () => {
  it('should fail when the font file cannot be loaded', async () => {
    const options = {
      fontPath: path.resolve(__dirname, 'helpers', 'missing.ttf'),
      fontFamily: 'Missing Font',
    };

    await expect(generate('Hello', options)).rejects.toThrow(
      /Could not load the font file .*missing\.ttf/,
    );
    // Not remembered as registered after failing
    expect(() => generateSync('Hello', options)).toThrow(
      /Could not load the font file/,
    );
  });

  it('should fall back to png for unknown formats', async () => {
    const format = 'jpg' as ImageFormat;

    expect(await generate('Hello', { format })).toBe(await generate('Hello'));
    expect(generateBufferSync('Hello', { format })).toEqual(
      generateBufferSync('Hello'),
    );
  });

  it('should keep tabs when the font has no width for spaces', () => {
    const ctx = {
      measureText: (text: string) => ({
        width: text.replace(/[ \xA0\t]/g, '').length * 10,
      }),
    } as unknown as SKRSContext2D;

    expect(wrapText(ctx, 'a\tb', 1000, false)).toEqual(['a\tb']);
  });
});

import { generate } from '..';
import { boundingBox, readImageData, uriToBuf } from './helpers/readImageData';

const inkColumns = async (uri: string) => {
  const [x0, , x1] = boundingBox(await readImageData(uriToBuf(uri)));
  return [x0, x1];
};

describe('text direction', () => {
  it('should align start and end to the edges of the direction', async () => {
    expect(
      await generate('Hello', { direction: 'rtl', textAlign: 'start' }),
    ).toBe(await generate('Hello', { textAlign: 'right' }));
    expect(
      await generate('Hello', { direction: 'rtl', textAlign: 'end' }),
    ).toBe(await generate('Hello', { textAlign: 'left' }));
    expect(await generate('Hello', { textAlign: 'end' })).toBe(
      await generate('Hello', { textAlign: 'right' }),
    );
    expect(await generate('Hello', { textAlign: 'start' })).toBe(
      await generate('Hello', { textAlign: 'left' }),
    );
  });

  it('should place punctuation by the direction of the text', async () => {
    // A neutral character at the end of right-to-left text goes to the left
    expect(
      await generate('Hello!', { direction: 'rtl', textAlign: 'right' }),
    ).toBe(await generate('!Hello', { textAlign: 'right' }));
  });

  it('should count tab stops from the right for right-to-left text', async () => {
    const [plainStart] = await inkColumns(await generate('Hello'));
    const [tabbedStart] = await inkColumns(await generate('\tHello'));
    const tab = tabbedStart - plainStart;

    const options = { direction: 'rtl' as const, textAlign: 'start' as const };
    const [, rtlPlainEnd] = await inkColumns(await generate('Hello', options));
    const [, rtlTabbedEnd] = await inkColumns(
      await generate('\tHello', options),
    );

    expect(tab).toBeGreaterThanOrEqual(30);
    expect(Math.abs(rtlPlainEnd - rtlTabbedEnd - tab)).toBeLessThanOrEqual(1);
  });
});

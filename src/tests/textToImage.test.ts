import path from 'path';
import sizeOf from 'image-size';
import extractColors from './helpers/extractColors';
import {
  uriToBuf,
  readImageData,
  countWhitePixels,
  boundingBox,
} from './helpers/readImageData';
import longInput from './helpers/longInput';
import { generate, generateSync } from '..';
import takeSnapshot from './helpers/takeSnapshot';
import { Canvas, createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { ComputedOptions } from '../@types';

describe('the text-to-image generator', () => {
  it('should return a promise', () => {
    expect(generate('Hello world')).toBeInstanceOf(Promise);
  });

  it('should have a sync version', () => {
    expect(typeof generateSync('Hello world')).toEqual('string');
  });

  it('should generate an image data url', async () => {
    const dataUri = await generate('Hello world');

    expect(dataUri).toMatch(/^data:image\/png;base64/);

    takeSnapshot(dataUri);
  });

  it("should generate equal width but longer png when there's plenty of text", async () => {
    const uri1 = await generate('Hello world');
    const uri2 = await generate(
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Ut dolor eros, lobortis ac orci a, molestie sagittis libero.',
    );

    const image1 = uriToBuf(uri1);
    const image2 = uriToBuf(uri2);

    const dimensions1 = sizeOf(image1);
    const dimensions2 = sizeOf(image2);

    expect(dimensions1.height).toBeGreaterThan(0);
    expect(dimensions1.height).toBeLessThan(dimensions2.height || 0);
    expect(dimensions1.width).toEqual(dimensions2.width);

    takeSnapshot(uri1);
    takeSnapshot(uri2);
  });

  it('should create a new lines when a \\n occurrs', async () => {
    const uri1 = await generate('Hello world');
    const uri2 = await generate('Hello world\nhello again');

    const dimensions1 = sizeOf(uriToBuf(uri1));
    const dimensions2 = sizeOf(uriToBuf(uri2));

    expect(dimensions1.height).toBeGreaterThan(0);
    expect(dimensions1.height).toBeLessThan(dimensions2.height || 0);
    expect(dimensions1.width).toEqual(dimensions2.width);

    takeSnapshot(uri1);
    takeSnapshot(uri2);
  });

  it('should create a new lines when a multiple \\n occurrs', async () => {
    const uri1 = await generate('Hello world\nhello again');
    const uri2 = await generate('Hello world\n\n\nhello again');

    const dimensions1 = sizeOf(uriToBuf(uri1));
    const dimensions2 = sizeOf(uriToBuf(uri2));

    expect(dimensions1.height).toBeGreaterThan(0);
    expect(dimensions1.height).toBeLessThan(dimensions2.height || 0);
    expect(dimensions1.width).toEqual(dimensions2.width);

    takeSnapshot(uri1);
    takeSnapshot(uri2);
  });

  it('should default to a 400 px wide image', async () => {
    const uri = await generate('Lorem ipsum dolor sit amet.');

    const dimensions = sizeOf(uriToBuf(uri));

    expect(dimensions.width).toEqual(400);

    takeSnapshot(uri);
  });

  it('should be configurable to use another image width', async () => {
    const uri = await generate('Lorem ipsum dolor sit amet.', {
      maxWidth: 500,
    });

    const dimensions = sizeOf(uriToBuf(uri));
    expect(dimensions.width).toEqual(500);

    takeSnapshot(uri);
  });

  it('should default to a white background no transparency', async () => {
    const uri = await generate('Lorem ipsum dolor sit amet.');

    const image = await readImageData(uriToBuf(uri));

    expect(image.frames.length).toEqual(1);
    expect(image.frames[0].data[0]).toEqual(0xff);
    expect(image.frames[0].data[1]).toEqual(0xff);
    expect(image.frames[0].data[2]).toEqual(0xff);
    expect(image.frames[0].data[3]).toEqual(0xff);

    takeSnapshot(uri);
  });

  it('should use the background color specified with no transparency', async () => {
    const uri = await generate('Lorem ipsum dolor sit amet.', {
      bgColor: '#001122',
    });

    const image = await readImageData(uriToBuf(uri));

    expect(image.frames.length).toEqual(1);
    expect(image.frames[0].data[0]).toEqual(0x00);
    expect(image.frames[0].data[1]).toEqual(0x11);
    expect(image.frames[0].data[2]).toEqual(0x22);
    expect(image.frames[0].data[3]).toEqual(0xff);

    takeSnapshot(uri);
  });

  it('should default to a black text color', async () => {
    const WIDTH = 720;
    const HEIGHT = 220;

    const uri = await generate('Lorem ipsum dolor sit amet.', {
      maxWidth: WIDTH,
      fontSize: 100,
      lineHeight: 100,
    });

    const imageData = uriToBuf(uri);

    const dimensions = sizeOf(imageData);
    expect(dimensions.width).toEqual(WIDTH);
    expect(dimensions.height).toEqual(HEIGHT);

    const image = await readImageData(imageData);
    const map = extractColors(image);

    // GIMP reports 256 colors on this image
    expect(Object.keys(map).length).toBeGreaterThanOrEqual(2);
    expect(Object.keys(map).length).toBeLessThanOrEqual(256);
    expect(map['#000000']).toBeGreaterThan(10);
    expect(map['#ffffff']).toBeGreaterThan(100);

    takeSnapshot(uri);
  });

  it('should use the text color specified', async () => {
    const WIDTH = 720;
    const HEIGHT = 220;

    const uri = await generate('Lorem ipsum dolor sit amet.', {
      maxWidth: WIDTH,
      fontSize: 100,
      lineHeight: 100,
      textColor: '#112233',
    });

    const imageData = uriToBuf(uri);

    const dimensions = sizeOf(imageData);
    expect(dimensions.width).toEqual(WIDTH);
    expect(dimensions.height).toEqual(HEIGHT);

    const image = await readImageData(imageData);
    const map = extractColors(image);

    // GIMP reports 256 colors on this image
    expect(Object.keys(map).length).toBeGreaterThanOrEqual(2);
    expect(Object.keys(map).length).toBeLessThanOrEqual(256);
    expect(map['#000000']).toBeUndefined();
    expect(map['#112233']).toBeGreaterThan(10);
    expect(map['#ffffff']).toBeGreaterThan(100);

    takeSnapshot(uri);
  });

  it('should use the font weight specified', async () => {
    const uri1 = await generate('Lorem ipsum dolor sit amet.', {
      fontWeight: 'bold',
    });
    const uri2 = await generate('Lorem ipsum dolor sit amet.', {
      fontWeight: 'normal',
    });

    const boldImg = await readImageData(uriToBuf(uri1));
    const normalImg = await readImageData(uriToBuf(uri2));
    const boldMap = extractColors(boldImg);
    const normalMap = extractColors(normalImg);

    // Check that we have more black and less white in the bold text image
    expect(boldMap['#000000']).toBeGreaterThan(normalMap['#000000']);
    expect(boldMap['#ffffff']).toBeLessThan(normalMap['#ffffff']);

    takeSnapshot(uri1);
    takeSnapshot(uri2);
  });

  it('should support right aligning text', async () => {
    const uri = await generate('Lorem ipsum dolor sit amet.', {
      textAlign: 'right',
    });

    const rightAlignData = await readImageData(uriToBuf(uri));

    // Expect all pixels on left side (up to 150px) to be white
    const whitePixels = countWhitePixels(
      rightAlignData,
      0,
      0,
      150,
      rightAlignData.height,
    );
    expect(whitePixels).toBe(rightAlignData.height * 150);

    // Expect some pixels on right side (from 150px) include non-white
    const nonWhitePixels = countWhitePixels(
      rightAlignData,
      150,
      0,
      rightAlignData.width,
      rightAlignData.height,
    );
    expect(nonWhitePixels).toBeLessThan(rightAlignData.height * 250);

    takeSnapshot(uri);
  });

  it('should support left aligning text', async () => {
    const uri = await generate('Lorem ipsum dolor sit amet.', {
      textAlign: 'left',
    });

    const leftAlignData = await readImageData(uriToBuf(uri));

    // Expect all pixels on right side (from 250px) to be white
    const whitePixels = countWhitePixels(
      leftAlignData,
      250,
      0,
      leftAlignData.width,
      leftAlignData.height,
    );
    expect(whitePixels).toBe(leftAlignData.height * 150);

    // Expect some pixels on left side (up to 250px) to be non-white
    const nonWhitePixels = countWhitePixels(
      leftAlignData,
      0,
      0,
      250,
      leftAlignData.height,
    );
    expect(nonWhitePixels).toBeLessThan(leftAlignData.height * 250);

    takeSnapshot(uri);
  });

  it('should support center aligning text', async () => {
    const uri = await generate('Lorem ipsum dolor sit amet.', {
      textAlign: 'center',
    });

    const centerAlignData = await readImageData(uriToBuf(uri));

    // Expect all pixels on left side (up to 80px) to be white
    const leftWhitePixels = countWhitePixels(
      centerAlignData,
      0,
      0,
      80,
      centerAlignData.height,
    );
    expect(leftWhitePixels).toBe(centerAlignData.height * 80);

    // Expect all pixels on right side (last 80px) to be white
    const rightWhitePixels = countWhitePixels(
      centerAlignData,
      centerAlignData.width - 80,
      0,
      centerAlignData.width,
      centerAlignData.height,
    );
    expect(rightWhitePixels).toBe(centerAlignData.height * 80);

    // Expect some pixels in the center (between 80 and width-80) to be non-white
    const centerWhitePixels = countWhitePixels(
      centerAlignData,
      80,
      0,
      centerAlignData.width - 80,
      centerAlignData.height,
    );
    expect(centerWhitePixels).toBeLessThan(
      centerAlignData.height * (centerAlignData.width - 160),
    );

    takeSnapshot(uri);
  });

  it('should support custom height', async () => {
    const uri = await generate('Lorem ipsum dolor sit amet.', {
      customHeight: 100,
    });

    const customHeight = await readImageData(uriToBuf(uri));

    expect(customHeight.height).toEqual(100);

    takeSnapshot(uri);
  });

  it('should warn if the text is longer than customHeight', async () => {
    const onWarning = jest.fn();
    const consoleSpy = jest.spyOn(console, 'warn');

    await generate(
      'Lorem ipsum dolor sit amet. Saturation point fluidity ablative weathered sunglasses soul-delay vehicle dolphin neon fetishism 3D-printed gang.',
      {
        customHeight: 20,
        onWarning,
      },
    );
    generateSync('Lorem ipsum dolor sit amet.', { customHeight: 20 });

    expect(onWarning).toHaveBeenCalledWith(
      'Text is longer than customHeight, clipping will occur.',
    );
    expect(consoleSpy).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('should support vertical align', async () => {
    const uri = await generate('Lorem ipsum dolor sit amet.', {
      textAlign: 'center',
      verticalAlign: 'center',
      customHeight: 100,
    });

    const verticalCenter = await readImageData(uriToBuf(uri));

    // First 35 pixel rows should be white
    const topWhitePixels = countWhitePixels(
      verticalCenter,
      0,
      0,
      verticalCenter.width,
      35,
    );
    expect(topWhitePixels).toBe(verticalCenter.width * 35);

    // Middle pixel rows should contain non-whites
    const centerWhitePixels = countWhitePixels(
      verticalCenter,
      0,
      35,
      verticalCenter.width,
      verticalCenter.height - 35,
    );
    expect(centerWhitePixels).toBeLessThan(
      verticalCenter.width * (verticalCenter.height - 70),
    );

    // Bottom 35 rows should be white
    const bottomWhitePixels = countWhitePixels(
      verticalCenter,
      0,
      verticalCenter.height - 35,
      verticalCenter.width,
      verticalCenter.height,
    );
    expect(bottomWhitePixels).toBe(verticalCenter.width * 35);

    takeSnapshot(uri);
  });

  it('should support custom font paths', async () => {
    const uri = await generate('S', {
      // Use a font that renders a black square with the 'S' character
      fontPath: path.resolve(__dirname, 'helpers', 'heydings_controls.ttf'),
      fontFamily: 'Heydings Controls',
      margin: 0,
    });

    const customFontData = await readImageData(uriToBuf(uri));
    const [x0, y0, x1, y1] = boundingBox(customFontData);

    // Check that the dark pixels form a filled square
    expect(x1 - x0).toBeGreaterThanOrEqual(8);
    expect(y1 - y0).toBe(x1 - x0);
    expect(
      countWhitePixels(customFontData, x0 + 1, y0 + 1, x1 - 1, y1 - 1),
    ).toBe(0);

    takeSnapshot(uri);
  });

  it('should support very long inputs', async () => {
    const uri = await generate(longInput, {});

    const imageData = await readImageData(uriToBuf(uri));
    expect(imageData.height).toBeGreaterThan(3000);

    takeSnapshot(uri);
  });

  it('should support leading tabs', async () => {
    const uri = await generate(
      `\tDuis mollis, est non commodo luctus, nisi erat porttitor ligula, eget lacinia odio sem nec elit. Maecenas sed diam eget risus varius blandit sit amet non magna. Donec id elit non mi porta gravida at eget metus. \n\tAenean eu leo quam. Pellentesque ornare sem lacinia quam venenatis vestibulum.`,
    );

    const imageData = await readImageData(uriToBuf(uri));
    // Check that we only have only white pixels in the top left corner
    const whitePixels1 = countWhitePixels(imageData, 0, 0, 35, 35);
    expect(whitePixels1).toBe(35 * 35);

    const whitePixels2 = countWhitePixels(imageData, 0, 145, 35, 175);
    expect(whitePixels2).toBe(35 * (175 - 145));

    takeSnapshot(uri);
  });

  it('should align tabs to tab stops', async () => {
    const inkColumns = async (content: string) => {
      const [x0, , x1] = boundingBox(
        await readImageData(uriToBuf(await generate(content))),
      );
      return [x0, x1];
    };

    const [plainStart, plainEnd] = await inkColumns('Hello');
    const [tabbedStart, tabbedEnd] = await inkColumns('\tHello');
    const [, afterTextEnd] = await inkColumns('ab\tHello');
    const [twoTabsStart] = await inkColumns('\t\tHello');
    const tab = tabbedStart - plainStart;

    // A tab is as wide as 8 spaces
    expect(tab).toBeGreaterThanOrEqual(30);
    expect(tabbedEnd - plainEnd).toBe(tab);
    expect(Math.abs(twoTabsStart - plainStart - 2 * tab)).toBeLessThanOrEqual(
      1,
    );
    // A tab after text moves the text to the same tab stop
    expect(afterTextEnd).toBe(tabbedEnd);
  });

  it('should count tab stops from the start of each wrapped line', async () => {
    const options = { maxWidth: 140 };
    const wrapped = await generate('aaaa bbbb\tcccc', options);
    const explicit = await generate('aaaa\nbbbb\tcccc', options);

    expect(sizeOf(uriToBuf(wrapped)).height).toBe(76);
    expect(wrapped).toBe(explicit);
  });

  it('should align lines with tabs like other lines', async () => {
    const left = async (content: string, textAlign: 'center' | 'right') => {
      const [x0] = boundingBox(
        await readImageData(uriToBuf(await generate(content, { textAlign }))),
      );
      return x0;
    };
    const [plainStart] = boundingBox(
      await readImageData(uriToBuf(await generate('Hello'))),
    );
    const [tabbedStart] = boundingBox(
      await readImageData(uriToBuf(await generate('\tHello'))),
    );
    const tab = tabbedStart - plainStart;

    // The tab widens the line, so Hello moves by half the tab when centered
    // and stays put when right aligned
    expect(
      Math.abs(
        (await left('\tHello', 'center')) -
          (await left('Hello', 'center')) -
          tab / 2,
      ),
    ).toBeLessThanOrEqual(1);
    expect(await left('\tHello', 'right')).toBe(await left('Hello', 'right'));
  });

  it('should support leading non-breaking spaces', async () => {
    const uri = await generate(
      `\xA0\xA0\xA0Duis mollis\n\xA0\xA0\xA0\xA0\xA0Aenean eu leo`,
    );

    const imageData = await readImageData(uriToBuf(uri));
    // Check that we only have only white pixels in the top left corner
    const whitePixels1 = countWhitePixels(imageData, 0, 0, 20, 30);
    expect(whitePixels1).toBe(20 * 30);

    const whitePixels2 = countWhitePixels(imageData, 0, 38, 30, 66);
    expect(whitePixels2).toBe(30 * (66 - 38));

    takeSnapshot(uri);
  });

  it('should trim spaces between words', async () => {
    const spacesURI = await generate(
      'Lorem     ipsum     dolor     sit     amet     consectetur     adipiscing     elit     sed     do     eiusmod     tempor     incididunt',
      {
        maxWidth: 400,
      },
    );
    const nonBreakingSpacesURI = await generate(
      `Lorem\xA0\xA0\xA0\xA0\xA0ipsum\xA0\xA0\xA0\xA0\xA0dolor\xA0\xA0\xA0\xA0\xA0sit\xA0\xA0\xA0\xA0\xA0amet\xA0\xA0\xA0\xA0\xA0consectetur\xA0\xA0\xA0\xA0\xA0adipiscing\xA0\xA0\xA0\xA0\xA0elit\xA0\xA0\xA0\xA0\xA0sed\xA0\xA0\xA0\xA0\xA0do\xA0\xA0\xA0\xA0\xA0eiusmod\xA0\xA0\xA0\xA0\xA0tempor\xA0\xA0\xA0\xA0\xA0incididunt`,
      {
        maxWidth: 400,
      },
    );

    const imageData1 = await readImageData(uriToBuf(spacesURI));
    const imageData2 = await readImageData(uriToBuf(nonBreakingSpacesURI));
    // Expect image1 to be higher than image 2, since we have
    // a fixed max width image and non breaking spaces
    // won't wrap onto multiple lines
    expect(imageData1.height).toBeGreaterThan(imageData2.height);

    // The image with non breaking spaces should have more non-white pixels
    // than the image with regular spaces, since they're removed
    const whitePixels1 = countWhitePixels(imageData1, 0, 0, 85, 25);
    const whitePixels2 = countWhitePixels(imageData2, 0, 0, 85, 25);

    expect(whitePixels2).toBeGreaterThan(whitePixels1);

    takeSnapshot(spacesURI);
    takeSnapshot(nonBreakingSpacesURI);
  });

  it('should not duplicate text with transparent background', async () => {
    const uri = await generate(`Cases in Kanyakum district`, {
      customHeight: 900,
      verticalAlign: 'center',
      bgColor: 'transparent',
    });

    const {
      frames: [{ data }],
    } = await readImageData(uriToBuf(uri));
    // The top 100 pixel rows should not have any data
    const topRowsData = data.slice(0, 400 * 100 * 4); // 400px wide, 100px high, 4 values per pixel
    const rgbaSum = topRowsData.reduce((acc, cur) => acc + cur, 0);

    expect(rgbaSum).toBe(0);
  });

  it('should support extensions', async () => {
    expect.assertions(2);
    await generate('Lorem ipsum dolor sit amet.', {
      customHeight: 200,
      extensions: [
        (canvas: Canvas, conf: ComputedOptions) => {
          expect(canvas.height).toBe(200);
          expect(conf.customHeight).toBe(200);
          return canvas;
        },
      ],
    });
  });
  it('should only register a custom font once', async () => {
    const registerSpy = jest.spyOn(GlobalFonts, 'registerFromPath');
    const options = {
      fontPath: path.resolve(__dirname, 'helpers', 'heydings_controls.ttf'),
      fontFamily: 'Heydings Controls Once',
    };

    await generate('S', options);
    await generate('S', options);
    generateSync('S', options);

    expect(registerSpy).toHaveBeenCalledTimes(1);
    registerSpy.mockRestore();
  });

  it('should let long words overflow by default', async () => {
    const uri = await generate('x'.repeat(200));

    expect(sizeOf(uriToBuf(uri)).height).toBe(48);
  });

  it('should break long words with wordBreak: break-word', async () => {
    const text = `See https://example.com/${'x'.repeat(200)} for details`;
    const normalUri = await generate(text);
    const breakWordUri = await generate(text, { wordBreak: 'break-word' });

    const normalHeight = sizeOf(uriToBuf(normalUri)).height;
    const breakWordHeight = sizeOf(uriToBuf(breakWordUri)).height;
    expect(breakWordHeight).toBeGreaterThan(normalHeight);

    takeSnapshot(breakWordUri);
  });

  it('should support vertical align bottom', async () => {
    const text = 'Lorem ipsum dolor sit amet.';
    const topUri = await generate(text, { customHeight: 100 });
    const bottomUri = await generate(text, {
      verticalAlign: 'bottom',
      customHeight: 100,
    });

    const top = await readImageData(uriToBuf(topUri));
    const bottom = await readImageData(uriToBuf(bottomUri));
    const { width, height } = bottom;

    const shift = 72 - 10;
    const rowBytes = width * 4;

    expect(countWhitePixels(bottom, 0, 0, width, shift)).toBe(width * shift);
    expect(bottom.frames[0].data.slice(shift * rowBytes)).toEqual(
      top.frames[0].data.slice(0, (height - shift) * rowBytes),
    );

    takeSnapshot(bottomUri);
  });

  it('should paint gradient backgrounds across the whole image', async () => {
    const gradient = createCanvas(1, 1)
      .getContext('2d')
      .createLinearGradient(0, 0, 400, 0);
    gradient.addColorStop(0, '#ff0000');
    gradient.addColorStop(1, '#0000ff');

    const uri = await generate('', { bgColor: gradient });

    const {
      width,
      frames: [{ data }],
    } = await readImageData(uriToBuf(uri));
    const pixelAt = (x: number, y: number) =>
      data.slice((y * width + x) * 4, (y * width + x) * 4 + 4);

    const marginPixel = pixelAt(200, 5);
    pixelAt(200, 20).forEach((value, i) => {
      expect(Math.abs(value - marginPixel[i])).toBeLessThanOrEqual(1);
    });
  });
});

import {
  createCanvas,
  registerFont,
  Canvas,
  CanvasRenderingContext2D,
} from 'canvas';
import {
  GenerateFunction,
  ComputedOptions,
  GenerateOptionsAsync,
  GenerateOptionsSync,
  GenerateFunctionSync,
  GenerateBufferFunction,
  GenerateBufferFunctionSync,
} from './@types';

const defaults = {
  bgColor: '#fff',
  customHeight: 0,
  fontFamily: 'Helvetica',
  fontPath: '',
  fontSize: 18,
  fontWeight: 'normal',
  lineHeight: 28,
  margin: 10,
  maxWidth: 400,
  textAlign: 'left' as const,
  textColor: '#000',
  verticalAlign: 'top',
  wordBreak: 'normal' as const,
  format: 'png' as const,
  quality: 0.75,
  scale: 1,
  extensions: [],
};

// node-canvas keeps every registered font, so register each font only once
// instead of on every call
const registeredFonts = new Set<string>();

const registerFontOnce = (fontPath: string, family: string) => {
  const key = `${fontPath}\0${family}`;
  if (!registeredFonts.has(key)) {
    registerFont(fontPath, { family });
    registeredFonts.add(key);
  }
};

// Graphemes are what the reader sees as one character. Breaking words on them
// instead of on code points never splits an emoji or an accented letter.
const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: 'grapheme',
});

const measure = (ctx: CanvasRenderingContext2D, text: string) =>
  ctx.measureText(text).width;

const breakLongLine = (
  ctx: CanvasRenderingContext2D,
  line: string,
  maxWidth: number,
) => {
  const chunks: string[] = [];
  let graphemes = Array.from(
    graphemeSegmenter.segment(line),
    ({ segment }) => segment,
  );

  while (graphemes.length > 1 && measure(ctx, graphemes.join('')) > maxWidth) {
    // Binary search for the longest part that fits. Always take at least one
    // grapheme, even if it doesn't fit on its own, to make progress.
    let low = 1;
    let high = graphemes.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (measure(ctx, graphemes.slice(0, mid).join('')) <= maxWidth) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    chunks.push(graphemes.slice(0, low).join(''));
    graphemes = graphemes.slice(low);
  }

  return { chunks, rest: graphemes.join('') };
};

const wrapText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  breakWords: boolean,
) => {
  const lines: string[] = [];

  for (const paragraph of text.split('\n')) {
    let line = '';

    for (const word of paragraph.split(' ')) {
      // Append one word to the line and see if its width exceeds the maxWidth.
      // Also trim the testLine since `line` will be empty in the
      // beginning, causing a leading white space character otherwise.
      // Use a negative lookbehind in the regex due to
      // https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS.
      const testLine = `${line} ${word}`.replace(/^ +|(?<! ) +$/g, '');

      if (line && measure(ctx, testLine) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = testLine;
      }

      if (breakWords) {
        const { chunks, rest } = breakLongLine(ctx, line, maxWidth);
        lines.push(...chunks);
        line = rest;
      }
    }

    lines.push(line);
  }

  return lines;
};

const setTextStyles = (
  ctx: CanvasRenderingContext2D,
  conf: ComputedOptions,
) => {
  ctx.font = `${conf.fontWeight.toString()} ${conf.fontSize.toString()}px ${conf.fontFamily}`;
  ctx.textAlign = conf.textAlign;
  ctx.textBaseline = 'top';
};

const createImageCanvas = (content: string, conf: ComputedOptions) => {
  const { fontPath, fontFamily, fontSize, lineHeight, margin, maxWidth } = conf;

  // Register a custom font
  if (fontPath) {
    registerFontOnce(fontPath, fontFamily);
  }

  // Max width of text itself must be the image max width reduced by
  // left-right margins
  const textWidth = maxWidth - margin * 2;

  // First pass: Measure the text so we can create a canvas big enough
  // to fit the text.
  // This has to be done since we can't resize the canvas on the fly
  // without losing the settings of the 2D context
  // https://github.com/Automattic/node-canvas/issues/1625
  const measureCtx = createCanvas(1, 1).getContext('2d');
  setTextStyles(measureCtx, conf);
  const lines = wrapText(
    measureCtx,
    content,
    textWidth,
    conf.wordBreak === 'break-word',
  );

  // Increase the size of the text layer by the line height
  // But in case the line height is less than the font size, we increase
  // by font size in order to prevent clipping.
  const textHeight =
    (lines.length - 1) * lineHeight + Math.max(lineHeight, fontSize);
  const textHeightWithMargins = textHeight + margin * 2;

  if (conf.customHeight && conf.customHeight < textHeightWithMargins) {
    console.warn('Text is longer than customHeight, clipping will occur.');
  }

  const height = conf.customHeight || textHeightWithMargins;
  const canvas = createCanvas(
    Math.round(maxWidth * conf.scale),
    Math.round(height * conf.scale),
  );
  const ctx = canvas.getContext('2d');
  ctx.scale(conf.scale, conf.scale);

  ctx.fillStyle = conf.bgColor;
  ctx.fillRect(0, 0, maxWidth, height);

  // Offset for the extra space under the last line to make bottom
  // and top whitespace equal.
  // But only up until the bottom of the text (i.e. don't consider a
  // line height less than the font size)
  const trailingSpace = Math.max(0, lineHeight - fontSize);

  let textY = margin;
  if (conf.customHeight && conf.verticalAlign === 'center') {
    textY = (conf.customHeight - textHeight + trailingSpace) / 2;
  } else if (conf.customHeight && conf.verticalAlign === 'bottom') {
    textY = conf.customHeight - margin - textHeight + trailingSpace;
  }
  // Whole pixels keep the text sharp
  textY = Math.trunc(textY);

  let textX = margin;
  const textAlign = conf.textAlign.toLowerCase();
  if (textAlign === 'center') {
    textX += textWidth / 2;
  } else if (textAlign === 'right' || textAlign === 'end') {
    textX += textWidth;
  }

  // Keep overflowing text (like long words with wordBreak 'normal') inside
  // the margins
  ctx.save();
  ctx.beginPath();
  ctx.rect(margin, textY, textWidth, textHeight);
  ctx.clip();

  ctx.fillStyle = conf.textColor;
  setTextStyles(ctx, conf);
  lines.forEach((line, i) => {
    ctx.fillText(line, textX, textY + i * lineHeight);
  });

  ctx.restore();

  return canvas;
};

const mimeTypes = {
  png: 'image/png',
  jpeg: 'image/jpeg',
} as const;

const toDataUrl = (buffer: Buffer, conf: ComputedOptions) =>
  `data:${mimeTypes[conf.format]};base64,${buffer.toString('base64')}`;

const encodeSync = (canvas: Canvas, conf: ComputedOptions) =>
  conf.format === 'jpeg'
    ? canvas.toBuffer('image/jpeg', { quality: conf.quality })
    : canvas.toBuffer('image/png');

// The callback versions of toBuffer encode the image off the main thread
const encode = (canvas: Canvas, conf: ComputedOptions) =>
  new Promise<Buffer>((resolve, reject) => {
    const callback = (err: Error | null, buffer: Buffer) => {
      if (err) {
        reject(err);
      } else {
        resolve(buffer);
      }
    };

    if (conf.format === 'jpeg') {
      canvas.toBuffer(callback, 'image/jpeg', { quality: conf.quality });
    } else {
      canvas.toBuffer(callback, 'image/png');
    }
  });

const render = async (content: string, config?: GenerateOptionsAsync) => {
  const conf: ComputedOptions<GenerateOptionsAsync> = {
    ...defaults,
    ...config,
  };
  const canvas = createImageCanvas(content, conf);

  const finalCanvas = await conf.extensions.reduce<Promise<Canvas>>(
    async (prevCanvasPromise, extension) => {
      const resolvedPrev = await prevCanvasPromise;
      return extension(resolvedPrev, conf);
    },
    Promise.resolve(canvas),
  );

  return { canvas: finalCanvas, conf };
};

const renderSync = (content: string, config?: GenerateOptionsSync) => {
  const conf: ComputedOptions<GenerateOptionsSync> = { ...defaults, ...config };
  const canvas = createImageCanvas(content, conf);

  const finalCanvas = conf.extensions.reduce<Canvas>(
    (prevCanvas, extension) => {
      return extension(prevCanvas, conf);
    },
    canvas,
  );

  return { canvas: finalCanvas, conf };
};

export const generateBuffer: GenerateBufferFunction<
  GenerateOptionsAsync
> = async (content, config) => {
  const { canvas, conf } = await render(content, config);
  return encode(canvas, conf);
};

export const generateBufferSync: GenerateBufferFunctionSync<
  GenerateOptionsSync
> = (content, config) => {
  const { canvas, conf } = renderSync(content, config);
  return encodeSync(canvas, conf);
};

export const generate: GenerateFunction<GenerateOptionsAsync> = async (
  content,
  config,
) => {
  const { canvas, conf } = await render(content, config);
  return toDataUrl(await encode(canvas, conf), conf);
};

export const generateSync: GenerateFunctionSync<GenerateOptionsSync> = (
  content,
  config,
) => {
  const { canvas, conf } = renderSync(content, config);
  return toDataUrl(encodeSync(canvas, conf), conf);
};

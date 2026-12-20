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
  extensions: [],
};

// node-canvas keeps every registered font for the lifetime of the process,
// so only register each font file/family combination once.
const registeredFonts = new Set<string>();

const registerFontOnce = (fontPath: string, family: string) => {
  const key = `${fontPath}\0${family}`;
  if (!registeredFonts.has(key)) {
    registerFont(fontPath, { family });
    registeredFonts.add(key);
  }
};

const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: 'grapheme',
});

const measure = (ctx: CanvasRenderingContext2D, text: string) =>
  ctx.measureText(text).width;

/**
 * Split a line that is too wide even on its own (e.g. a long URL) into
 * chunks that each fit within maxWidth. The last chunk is returned
 * separately so that following words can still be appended to it.
 */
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
    // Binary search for the longest prefix that fits (at least one grapheme)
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

/**
 * Word wrap the text into lines that fit within maxWidth.
 *
 * - `\n` starts a new line.
 * - Words are separated by normal spaces, which are collapsed and trimmed.
 *   Other whitespace (tabs, non-breaking spaces) is kept as is.
 * - With `breakWords`, words wider than maxWidth are broken into multiple
 *   lines. Otherwise they overflow (and get clipped).
 */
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
      // Append one word to the line and see if its width exceeds the
      // maxWidth. Also trim the testLine since `line` will be empty in the
      // beginning, causing a leading white space character otherwise.
      // Use a negative lookbehind in the regex due to
      // https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS.
      const testLine = `${line} ${word}`.replace(/^ +|(?<! ) +$/g, '');

      if (line && measure(ctx, testLine) > maxWidth) {
        // The line exceeded the width with one additional word, so finish
        // the line without the word and start a new one with it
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

  // Register a custom font. This must happen before any canvas is created.
  if (fontPath) {
    registerFontOnce(fontPath, fontFamily);
  }

  // The max width of the text itself is the image width reduced by the
  // left and right margins
  const textWidth = maxWidth - margin * 2;

  // First pass: Measure the text to know how tall the image needs to be.
  // This has to be done on a separate canvas since a canvas can't be
  // resized without losing the settings of its 2D context
  // https://github.com/Automattic/node-canvas/issues/1625
  const measureCtx = createCanvas(1, 1).getContext('2d');
  setTextStyles(measureCtx, conf);
  const lines = wrapText(
    measureCtx,
    content,
    textWidth,
    conf.wordBreak === 'break-word',
  );

  // The text block grows by the line height for each line. But in case the
  // line height is less than the font size, the last line takes up the
  // font size in order to prevent clipping.
  const textHeight =
    (lines.length - 1) * lineHeight + Math.max(lineHeight, fontSize);
  const textHeightWithMargins = textHeight + margin * 2;

  if (conf.customHeight && conf.customHeight < textHeightWithMargins) {
    console.warn('Text is longer than customHeight, clipping will occur.');
  }

  // Second pass: Draw the background and the text on the final canvas
  const height = conf.customHeight || textHeightWithMargins;
  const canvas = createCanvas(maxWidth, height);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = conf.bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Whitespace below the last line, when the line height exceeds the font
  // size. Taken into account when aligning so that the space above and
  // below the visible text is equal.
  const trailingSpace = Math.max(0, lineHeight - fontSize);

  let textY = margin;
  if (conf.customHeight && conf.verticalAlign === 'center') {
    textY = (conf.customHeight - textHeight + trailingSpace) / 2;
  } else if (conf.customHeight && conf.verticalAlign === 'bottom') {
    textY = conf.customHeight - margin - textHeight + trailingSpace;
  }
  // Stay on whole pixels for crisp text
  textY = Math.trunc(textY);

  let textX = margin;
  const textAlign = conf.textAlign.toLowerCase();
  if (textAlign === 'center') {
    textX += textWidth / 2;
  } else if (textAlign === 'right' || textAlign === 'end') {
    textX += textWidth;
  }

  // Confine the text to the text area inside the margins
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

export const generate: GenerateFunction<GenerateOptionsAsync> = async (
  content,
  config,
) => {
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

  const dataUrl = finalCanvas.toDataURL();
  return dataUrl;
};

export const generateSync: GenerateFunctionSync<GenerateOptionsSync> = (
  content,
  config,
) => {
  const conf: ComputedOptions<GenerateOptionsSync> = { ...defaults, ...config };
  const canvas = createImageCanvas(content, conf);

  const finalCanvas = conf.extensions.reduce<Canvas>(
    (prevCanvas, extension) => {
      return extension(prevCanvas, conf);
    },
    canvas,
  );

  const dataUrl = finalCanvas.toDataURL();
  return dataUrl;
};

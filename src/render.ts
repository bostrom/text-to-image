import {
  createCanvas,
  Canvas,
  SKRSContext2D as CanvasRenderingContext2D,
} from '@napi-rs/canvas';
import {
  ComputedOptions,
  GenerateOptions,
  GenerateOptionsAsync,
  GenerateOptionsSync,
} from './@types';
import { defaults } from './defaults';
import { registerFontOnce } from './fonts';
import { tabSegments, wrapText } from './wrapText';

const setTextStyles = (
  ctx: CanvasRenderingContext2D,
  conf: ComputedOptions,
  fontSize = conf.fontSize,
) => {
  ctx.font = `${conf.fontWeight.toString()} ${fontSize.toString()}px ${conf.fontFamily}`;
  ctx.textAlign = conf.textAlign;
  ctx.textBaseline = 'top';
  ctx.direction = conf.direction;
};

// 'start' and 'end' are the left or right edge depending on the direction
const physicalAlign = (conf: ComputedOptions) => {
  const align = conf.textAlign.toLowerCase();
  const rtl = conf.direction === 'rtl';
  if (align === 'start') {
    return rtl ? 'right' : 'left';
  }
  if (align === 'end') {
    return rtl ? 'left' : 'right';
  }
  return align;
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
    conf.onWarning('Text is longer than customHeight, clipping will occur.');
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
  const align = physicalAlign(conf);
  if (align === 'center') {
    textX += textWidth / 2;
  } else if (align === 'right') {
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
    const y = textY + i * lineHeight;
    if (!line.includes('\t')) {
      ctx.fillText(line, textX, y);
      return;
    }

    // Draw the parts between tabs from where the line starts: its left edge,
    // or its right edge for right-to-left text
    const { segments, width } = tabSegments(ctx, line);
    let left = textX;
    if (align === 'center') {
      left -= width / 2;
    } else if (align === 'right') {
      left -= width;
    }
    const rtl = conf.direction === 'rtl';
    ctx.textAlign = rtl ? 'right' : 'left';
    segments.forEach(({ text, x }) => {
      ctx.fillText(text, rtl ? left + width - x : left + x, y);
    });
    ctx.textAlign = conf.textAlign;
  });

  ctx.restore();

  // Extensions draw in device pixels, and may rely on the text styles
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  setTextStyles(ctx, conf, fontSize * conf.scale);

  return canvas;
};

// Leave out options set to undefined, so that they get their default value
const definedOptions = <T extends GenerateOptions>(config?: T) =>
  Object.fromEntries(
    Object.entries(config ?? {}).filter(([, value]) => value !== undefined),
  ) as Partial<T>;

export const render = async (
  content: string,
  config?: GenerateOptionsAsync,
) => {
  const conf: ComputedOptions<GenerateOptionsAsync> = {
    ...defaults,
    ...definedOptions(config),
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

export const renderSync = (content: string, config?: GenerateOptionsSync) => {
  const conf: ComputedOptions<GenerateOptionsSync> = {
    ...defaults,
    ...definedOptions(config),
  };
  const canvas = createImageCanvas(content, conf);

  const finalCanvas = conf.extensions.reduce<Canvas>(
    (prevCanvas, extension) => {
      return extension(prevCanvas, conf);
    },
    canvas,
  );

  return { canvas: finalCanvas, conf };
};

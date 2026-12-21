import { Canvas } from '@napi-rs/canvas';
import { ComputedOptions } from './@types';

const mimeTypes = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
} as const;

// The quality option is 0-1 like in the browser, the encoders take 0-100
const encoderQuality = (conf: ComputedOptions) =>
  Math.round(conf.quality * 100);

// Unknown formats (e.g. from JavaScript) fall back to PNG
const formatOf = (conf: ComputedOptions) =>
  Object.hasOwn(mimeTypes, conf.format) ? conf.format : 'png';

export const toDataUrl = (buffer: Buffer, conf: ComputedOptions) =>
  `data:${mimeTypes[formatOf(conf)]};base64,${buffer.toString('base64')}`;

export const encodeSync = (canvas: Canvas, conf: ComputedOptions) => {
  const format = formatOf(conf);
  switch (format) {
    case 'png':
      return canvas.encodeSync('png');
    case 'avif':
      return canvas.encodeSync('avif', encoderQuality(conf));
    default:
      return canvas.encodeSync(format, encoderQuality(conf));
  }
};

export const encode = (canvas: Canvas, conf: ComputedOptions) => {
  const format = formatOf(conf);
  switch (format) {
    case 'png':
      return canvas.encode('png');
    case 'avif':
      return canvas.encode('avif', encoderQuality(conf));
    default:
      return canvas.encode(format, encoderQuality(conf));
  }
};

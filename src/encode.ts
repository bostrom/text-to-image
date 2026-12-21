import { Canvas } from 'canvas';
import { ComputedOptions } from './@types';

const mimeTypes = {
  png: 'image/png',
  jpeg: 'image/jpeg',
} as const;

export const toDataUrl = (buffer: Buffer, conf: ComputedOptions) =>
  `data:${mimeTypes[conf.format]};base64,${buffer.toString('base64')}`;

export const encodeSync = (canvas: Canvas, conf: ComputedOptions) =>
  conf.format === 'jpeg'
    ? canvas.toBuffer('image/jpeg', { quality: conf.quality })
    : canvas.toBuffer('image/png');

// The callback versions of toBuffer encode the image off the main thread
export const encode = (canvas: Canvas, conf: ComputedOptions) =>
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

import { dirname, resolve } from 'path';
import { writeFileSync, mkdirSync } from 'fs';
import { Canvas } from '@napi-rs/canvas';
import { FileWriterOptions } from '../@types';

export const fileWriter = (options?: FileWriterOptions) => (canvas: Canvas) => {
  const fileName =
    options?.fileName ??
    `${new Date().toISOString().replace(/[\W.]/g, '')}.png`;

  mkdirSync(resolve(dirname(fileName)), { recursive: true });
  writeFileSync(fileName, canvas.toBuffer('image/png'));

  return canvas;
};

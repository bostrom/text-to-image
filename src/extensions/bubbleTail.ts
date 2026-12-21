import { createCanvas, Canvas } from '@napi-rs/canvas';
import { ComputedOptions } from '../@types';

export interface BubbleTailOptions {
  width: number;
  height: number;
}

export const bubbleTail =
  (options: BubbleTailOptions) => (canvas: Canvas, conf: ComputedOptions) => {
    if (options.width <= 0 || options.height <= 0) {
      return canvas;
    }

    // The canvas is in device pixels, the options in image pixels
    const width = options.width * conf.scale;
    const height = options.height * conf.scale;

    // create a new bigger canvas to accommodate the tail
    const tailedCanvas = createCanvas(canvas.width, canvas.height + height);
    const tailedCtx = tailedCanvas.getContext('2d');

    // copy the original image onto the new canvas
    tailedCtx.drawImage(canvas, 0, 0);

    // draw the tail
    tailedCtx.beginPath();
    tailedCtx.moveTo(
      tailedCanvas.width / 2 - width / 2,
      tailedCanvas.height - height,
    );
    tailedCtx.lineTo(tailedCanvas.width / 2, tailedCanvas.height);
    tailedCtx.lineTo(
      tailedCanvas.width / 2 + width / 2,
      tailedCanvas.height - height,
    );
    tailedCtx.closePath();
    tailedCtx.fillStyle = conf.bgColor;
    tailedCtx.fill();

    return tailedCanvas;
  };

import { Canvas } from 'canvas';
import { generate, generateSync } from '..';

const contextState = (canvas: Canvas) => {
  const ctx = canvas.getContext('2d');
  const { a, b, c, d, e, f } = ctx.getTransform();

  return {
    font: ctx.font,
    textAlign: ctx.textAlign,
    textBaseline: ctx.textBaseline,
    fillStyle: ctx.fillStyle,
    transform: [a, b, c, d, e, f],
  };
};

const options = {
  fontFamily: 'Arial',
  fontSize: 20,
  textAlign: 'center' as const,
  bgColor: '#ff0000',
};

describe('the canvas passed to extensions', () => {
  it('should have the text styles and background color set', async () => {
    expect.assertions(1);
    await generate('Hello world', {
      ...options,
      extensions: [
        (canvas) => {
          expect(contextState(canvas)).toEqual({
            font: 'normal 20px Arial',
            textAlign: 'center',
            textBaseline: 'top',
            fillStyle: '#ff0000',
            transform: [1, 0, 0, 1, 0, 0],
          });
          return canvas;
        },
      ],
    });
  });

  it('should be in device pixels when scaled', () => {
    expect.assertions(2);
    generateSync('Hello world', {
      ...options,
      scale: 2,
      extensions: [
        (canvas) => {
          expect(canvas.width).toBe(800);
          expect(contextState(canvas)).toMatchObject({
            font: 'normal 40px Arial',
            transform: [1, 0, 0, 1, 0, 0],
          });
          return canvas;
        },
      ],
    });
  });
});

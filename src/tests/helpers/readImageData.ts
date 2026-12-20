import { createCanvas, loadImage } from 'canvas';

export interface DecodedImage {
  width: number;
  height: number;
  frames: { data: Uint8ClampedArray }[];
}

export const uriToBuf = (imageUri: string) =>
  Buffer.from(imageUri.split(',')[1], 'base64');

export const readImageData = async (
  imageData: Buffer,
): Promise<DecodedImage> => {
  const image = await loadImage(imageData);
  const ctx = createCanvas(image.width, image.height).getContext('2d');
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, image.width, image.height);

  return { width: image.width, height: image.height, frames: [{ data }] };
};

export const countWhitePixels = (
  imageData: DecodedImage,
  fromCol: number,
  fromRow: number,
  toCol: number,
  toRow: number,
) =>
  imageData.frames[0].data.reduce((acc, cur, index) => {
    const alpha = (index + 1) % 4 === 0;
    const col = (index / 4) % imageData.width;
    const row = index / 4 / imageData.width;

    // each pixel has 4 values (RGBA), skip every 4th value (i.e. the alpha)
    return !alpha &&
      // only include values for pixels within the ranges
      col >= fromCol &&
      col < toCol &&
      row >= fromRow &&
      row < toRow
      ? acc + cur / 255
      : acc;
  }, 0) / 3;

import { generate } from '../../textToImage';
import { readImageData, uriToBuf } from './readImageData';

describe('readImageData', () => {
  it('should reject if the data is not an image', async () => {
    await expect(readImageData(Buffer.from('asdf'))).rejects.toThrow();
  });
  it('should resolve with image data', async () => {
    const imguri = await generate('asdf');
    const imageData = await readImageData(uriToBuf(imguri));
    expect(imageData.width).toBeDefined();
  });
});

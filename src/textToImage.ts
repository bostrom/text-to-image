import {
  GenerateFunction,
  GenerateOptionsAsync,
  GenerateOptionsSync,
  GenerateFunctionSync,
  GenerateBufferFunction,
  GenerateBufferFunctionSync,
} from './@types';
import { encode, encodeSync, toDataUrl } from './encode';
import { render, renderSync } from './render';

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

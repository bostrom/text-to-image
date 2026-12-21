import { Canvas, SKRSContext2D } from '@napi-rs/canvas';

export type {
  Canvas,
  SKRSContext2D,
  Image,
  ImageData,
  Path2D,
} from '@napi-rs/canvas';

export type GenerateFunction<T extends GenerateOptions> = (
  content: string,
  config?: T,
) => Promise<string>;

export type GenerateFunctionSync<T extends GenerateOptionsSync> = (
  content: string,
  config?: T,
) => string;

export type GenerateBufferFunction<T extends GenerateOptions> = (
  content: string,
  config?: T,
) => Promise<Buffer>;

export type GenerateBufferFunctionSync<T extends GenerateOptionsSync> = (
  content: string,
  config?: T,
) => Buffer;

export interface GenerateOptions {
  bgColor?: SKRSContext2D['fillStyle'];
  customHeight?: number;
  fontFamily?: string;
  fontPath?: string;
  fontSize?: number;
  fontWeight?: string | number;
  lineHeight?: number;
  margin?: number;
  maxWidth?: number;
  textAlign?: SKRSContext2D['textAlign'];
  direction?: TextDirection;
  textColor?: string;
  verticalAlign?: VerticalAlign | (string & {});
  wordBreak?: WordBreak;
  format?: ImageFormat;
  quality?: number;
  scale?: number;
  onWarning?: (message: string) => void;
  extensions?: Extension[];
}

export type TextDirection = 'ltr' | 'rtl';

export type ImageFormat = 'png' | 'jpeg' | 'webp' | 'avif';

export type WordBreak = 'normal' | 'break-word';

export type VerticalAlign = 'top' | 'center' | 'bottom';

export interface GenerateOptionsAsync extends GenerateOptions {
  extensions?: Extension[];
}

export interface GenerateOptionsSync extends GenerateOptions {
  extensions?: SyncExtension[];
}

export type SyncExtension = (canvas: Canvas, config: ComputedOptions) => Canvas;

export type AsyncExtension = (
  canvas: Canvas,
  config: ComputedOptions,
) => Promise<Canvas>;

export type Extension = SyncExtension | AsyncExtension;

export type ComputedOptions<T extends GenerateOptions = GenerateOptions> =
  Required<T>;

export interface FileWriterOptions {
  fileName?: string;
}

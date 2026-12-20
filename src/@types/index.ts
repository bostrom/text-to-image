import { Canvas, CanvasGradient, CanvasPattern, CanvasTextAlign } from 'canvas';

export type * from 'canvas';

export type GenerateFunction<T extends GenerateOptions> = (
  content: string,
  config?: T,
) => Promise<string>;

export type GenerateFunctionSync<T extends GenerateOptionsSync> = (
  content: string,
  config?: T,
) => string;

export interface GenerateOptions {
  bgColor?: string | CanvasGradient | CanvasPattern;
  customHeight?: number;
  fontFamily?: string;
  fontPath?: string;
  fontSize?: number;
  fontWeight?: string | number;
  lineHeight?: number;
  margin?: number;
  maxWidth?: number;
  textAlign?: CanvasTextAlign;
  textColor?: string;
  /**
   * Vertical alignment of the text, only applies with `customHeight`.
   * @default 'top'
   */
  verticalAlign?: VerticalAlign | (string & {});
  /**
   * How to handle words that are wider than the text area on their own.
   * `'normal'` lets them overflow and get clipped, `'break-word'` breaks
   * them onto multiple lines.
   * @default 'normal'
   */
  wordBreak?: WordBreak;
  extensions?: Extension[];
}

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

export interface fileWriterOptions {
  fileName?: string;
}

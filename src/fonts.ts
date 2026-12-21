import { GlobalFonts } from '@napi-rs/canvas';

// GlobalFonts keeps every registered font, so register each font only once
// instead of on every call
const registeredFonts = new Set<string>();

export const registerFontOnce = (fontPath: string, family: string) => {
  const key = `${fontPath}\0${family}`;
  if (!registeredFonts.has(key)) {
    if (!GlobalFonts.registerFromPath(fontPath, family)) {
      throw new Error(`Could not load the font file ${fontPath}`);
    }
    registeredFonts.add(key);
  }
};

import { registerFont } from 'canvas';

// node-canvas keeps every registered font, so register each font only once
// instead of on every call
const registeredFonts = new Set<string>();

export const registerFontOnce = (fontPath: string, family: string) => {
  const key = `${fontPath}\0${family}`;
  if (!registeredFonts.has(key)) {
    registerFont(fontPath, { family });
    registeredFonts.add(key);
  }
};

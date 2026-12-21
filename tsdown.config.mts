import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/extensions/fileWriter.ts',
    'src/extensions/bubbleTail.ts',
  ],
  format: ['esm', 'cjs'],
  dts: true,
  fixedExtension: true,
  clean: true,
});

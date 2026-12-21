import { CanvasRenderingContext2D } from 'canvas';

// Graphemes are what the reader sees as one character. Breaking words on them
// instead of on code points never splits an emoji or an accented letter.
const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: 'grapheme',
});

const measure = (ctx: CanvasRenderingContext2D, text: string) =>
  ctx.measureText(text).width;

const breakLongLine = (
  ctx: CanvasRenderingContext2D,
  line: string,
  maxWidth: number,
) => {
  const chunks: string[] = [];
  let graphemes = Array.from(
    graphemeSegmenter.segment(line),
    ({ segment }) => segment,
  );

  while (graphemes.length > 1 && measure(ctx, graphemes.join('')) > maxWidth) {
    // Binary search for the longest part that fits. Always take at least one
    // grapheme, even if it doesn't fit on its own, to make progress.
    let low = 1;
    let high = graphemes.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (measure(ctx, graphemes.slice(0, mid).join('')) <= maxWidth) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    chunks.push(graphemes.slice(0, low).join(''));
    graphemes = graphemes.slice(low);
  }

  return { chunks, rest: graphemes.join('') };
};

export const wrapText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  breakWords: boolean,
) => {
  const lines: string[] = [];

  for (const paragraph of text.split('\n')) {
    let line = '';

    for (const word of paragraph.split(' ')) {
      // Append one word to the line and see if its width exceeds the maxWidth.
      // Also trim the testLine since `line` will be empty in the
      // beginning, causing a leading white space character otherwise.
      // Use a negative lookbehind in the regex due to
      // https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS.
      const testLine = `${line} ${word}`.replace(/^ +|(?<! ) +$/g, '');

      if (line && measure(ctx, testLine) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = testLine;
      }

      if (breakWords) {
        const { chunks, rest } = breakLongLine(ctx, line, maxWidth);
        lines.push(...chunks);
        line = rest;
      }
    }

    lines.push(line);
  }

  return lines;
};

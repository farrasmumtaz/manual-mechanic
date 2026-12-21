import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Safari on iPhone zooms the page when a focused input has text smaller than 16px.
it('keeps the login input text at 16px or larger', () => {
  const css = readFileSync('src/auth.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const sizes = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selector]) => selector.split(',').some((part) => /\.input(:[\w-]+(\([^)]*\))?)*$/.test(part.trim())))
    .flatMap(([, , body]) => [...body.matchAll(/font-size:\s*([^;]+)/g)].map((match) => match[1].trim()));

  expect(sizes).not.toHaveLength(0);
  for (const size of sizes) {
    const [, value, unit] = /^([\d.]+)(px|rem)$/.exec(size) ?? [];
    expect(Number(value) * (unit === 'rem' ? 16 : 1), `font-size: ${size}`).toBeGreaterThanOrEqual(16);
  }
});

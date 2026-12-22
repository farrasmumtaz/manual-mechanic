// vite.config.ts compiles every element in src/ to these calls instead of React's own.
import * as React from 'react/jsx-runtime';
import { localize } from './localize';

type Create = (type: unknown, props: Record<string, unknown>, key?: unknown) => unknown;
const { jsx: one, jsxs: many } = React as unknown as { jsx: Create; jsxs: Create };

export const Fragment = React.Fragment;
export const jsx: Create = (type, props, key) => one(type, localize(type, props), key);
export const jsxs: Create = (type, props, key) => many(type, localize(type, props), key);

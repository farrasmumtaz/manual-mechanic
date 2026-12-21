import * as React from 'react/jsx-dev-runtime';
import { localize } from './localize';

type Create = (type: unknown, props: Record<string, unknown>, ...rest: unknown[]) => unknown;
const { jsxDEV: create } = React as unknown as { jsxDEV: Create };

export const Fragment = React.Fragment;
export const jsxDEV: Create = (type, props, ...rest) => create(type, localize(type, props), ...rest);

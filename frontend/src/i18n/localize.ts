import { Fragment, type ReactNode } from 'react';
import { language, translate } from './translate';

const TEXT_PROPS = ['title', 'aria-label', 'placeholder', 'alt', 'label', 'aria-description', 'aria-roledescription', 'aria-valuetext'];
/** Text that is data or code, never a sentence for the reader. */
const SKIP = new Set(['style', 'script', 'code', 'pre']);

const inChild = (child: ReactNode): ReactNode =>
  typeof child === 'string' ? translate(child) : Array.isArray(child) ? child.map(inChild) : child;

/** Props of an HTML element (or fragment) with their text in the chosen language. */
export function localize(type: unknown, props: Record<string, unknown>): Record<string, unknown> {
  if (language() === 'id' || !props || (typeof type !== 'string' && type !== Fragment)) return props;
  if (SKIP.has(type as string) || props.translate === 'no') return props;
  const next = { ...props };
  // What someone typed in a text box is theirs; only its hint and label are ours.
  if (next.children != null && type !== 'textarea') next.children = inChild(next.children as ReactNode);
  for (const name of TEXT_PROPS) if (typeof next[name] === 'string') next[name] = translate(next[name] as string);
  return next;
}

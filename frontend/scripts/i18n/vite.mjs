import { fileURLToPath } from 'node:url';

const file = (name) => fileURLToPath(new URL(`../../src/i18n/${name}`, import.meta.url));
const alias = {
  'mm-i18n/jsx-dev-runtime': file('jsx-dev-runtime.ts'),
  'mm-i18n/jsx-runtime': file('jsx-runtime.ts'),
};

/** Pass to react(), together with the i18n() plugin: JSX then goes through src/i18n, which translates its text. */
export const jsxImportSource = 'mm-i18n';

export const i18n = () => ({
  name: 'mm-i18n',
  enforce: 'post',
  config(config) {
    // The React plugin asks for a bundled copy of its JSX source. That second copy would not know the chosen language.
    const deps = config.optimizeDeps;
    if (deps?.include) deps.include = deps.include.filter((id) => !(id in alias));
    return { resolve: { alias }, optimizeDeps: { exclude: Object.keys(alias), include: ['react/jsx-runtime', 'react/jsx-dev-runtime'] } };
  },
});

import tailwindcss from 'tailwindcss';
import postcssOklabFunction from '@csstools/postcss-oklab-function';
import autoprefixer from 'autoprefixer';
import postcssTizenCompat from './scripts/postcss-tizen-compat.mjs';

export default {
  plugins: [
    tailwindcss(),
    postcssOklabFunction({
      preserve: false,
      enableProgressiveCustomProperties: false,
    }),
    autoprefixer(),
    postcssTizenCompat(),
  ],
};

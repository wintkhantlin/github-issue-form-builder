import { defineConfig } from 'vite'
import solid from 'vite-plugin-solid'
import tailwindcss from '@tailwindcss/vite'
import devtools from 'solid-devtools/vite'
import { join } from 'path';
import { partytownVite } from '@qwik.dev/partytown/utils';

export default defineConfig({
  plugins: [
    tailwindcss(),
    solid(),
    devtools(),
    partytownVite({
      dest: join(import.meta.dirname, 'dist', '~partytown'),
    }),
  ],
  base: "/github-issue-template-generator"
})

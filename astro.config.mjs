import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwind from '@astrojs/tailwind';
import { preparePhotos } from './scripts/photos.mjs';

export default defineConfig({
  site: 'https://bearlakejason.com',
  integrations: [
    tailwind(),
    sitemap(),
    {
      name: 'responsive-photos',
      hooks: {
        'astro:config:setup': async ({ command }) => {
          if (command === 'build' || command === 'dev') await preparePhotos();
        },
      },
    },
  ],
});

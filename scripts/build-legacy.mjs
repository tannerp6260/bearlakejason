import { navigation } from '../src/data/navigation.ts';
import { writeLegacyPages } from './legacy-pages.mjs';

await writeLegacyPages('legacy-pages', navigation.map(item => item.href));

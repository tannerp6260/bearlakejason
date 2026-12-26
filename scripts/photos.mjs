import sharp from 'sharp';
import { mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const path = name => fileURLToPath(new URL('../public/images/' + name, import.meta.url));

// Keep the original public URLs available for social cards and existing links.
export async function preparePhotos() {
  const sunset = 'scenery/bearlake_sunset2.jpeg';
  const source = await access(path(sunset)).then(() => sunset, () => 'scenery/bearlake_sunset.jpeg');
  await mkdir(path('responsive'), { recursive: true });
  for (const [file, name, widths] of [
    ['headshots/jp_headshot.png', 'jason', [48, 96, 144, 448, 896]],
    [source, 'lake', [768, 1280, 1920, 2560]],
  ]) {
    const photo = sharp(path(file)).rotate();
    for (const width of widths) {
      await photo.clone().resize({ width, withoutEnlargement: true })
        .webp({ quality: name === 'lake' ? 82 : 85 })
        .toFile(path('responsive/' + name + '-' + width + '.webp'));
    }
  }
}

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// GitHub Pages is a legacy project subpath. Each old page points at a fixed
// destination, never a host or redirect URL supplied by a visitor.
export async function writeLegacyPages(directory, paths) {
  for (const path of paths) {
    if (!/^\/(?:[a-z0-9-]+\/)*$/.test(path)) throw new Error('Invalid legacy route');
    const target = 'https://bearlakejason.com' + path;
    const folder = join(directory, path);
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, 'index.html'), `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<title>Jason Petersen</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${target}">
<script>location.replace("${target}" + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>
</head><body><a href="${target}">BearLakeJason.com</a></body></html>
`);
  }
}

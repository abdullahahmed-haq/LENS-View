import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

export async function serve(directory, port = 0) {
  const root = resolve(directory);
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webm': 'video/webm' };
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
      const entry = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
      if (!entry.startsWith(root + sep)) throw new Error('Invalid route');
      const info = await stat(entry);
      if (!info.isFile()) throw new Error('File required');
      const type = types[extname(entry)] || 'application/octet-stream';
      const range = request.headers.range;
      if (range) {
        const match = /^bytes=(\d+)-(\d*)$/.exec(range);
        const first = Number(match?.[1]);
        const last = match?.[2] ? Math.min(info.size - 1, Number(match[2])) : info.size - 1;
        if (!match || first > last || first >= info.size) {
          response.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end();
          return;
        }
        response.writeHead(206, {
          'Content-Type': type,
          'Content-Length': last - first + 1,
          'Accept-Ranges': 'bytes',
          'Content-Range': `bytes ${first}-${last}/${info.size}`,
        });
        createReadStream(entry, { start: first, end: last }).pipe(response);
        return;
      }
      response.writeHead(200, { 'Content-Type': type, 'Content-Length': info.size, 'Accept-Ranges': 'bytes' });
      createReadStream(entry).pipe(response);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });
  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', done);
  });
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}

if (process.argv[1]?.endsWith('/scripts/serve.mjs')) {
  const { url } = await serve('playground', 4173);
  console.log(`LENS design system playground: ${url}`);
}

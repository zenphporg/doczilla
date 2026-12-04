// A static file server that answers the way a clean-URL host does: /a/b serves a/b.html,
// /a/ serves a/index.html, anything else is a 404. The scraper's crawl test and the search
// e2e site both serve built fixture pages with it.
import { readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import path from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const isFile = (file: string) => statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;

export const serveStatic = async (
  dir: string,
  port = 0,
  host = '127.0.0.1'
): Promise<{ server: Server; origin: string }> => {
  const root = path.resolve(dir);
  const server = createServer((req, res) => {
    const url = decodeURI(new URL(req.url ?? '/', 'http://x').pathname);
    const candidates = url.endsWith('/') ? [`${url}index.html`] : [url, `${url}.html`, `${url}/index.html`];
    const file = candidates
      .map((candidate) => path.join(root, candidate))
      .find((full) => full.startsWith(root) && isFile(full));

    if (!file) {
      res.statusCode = 404;
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.end(isFile(path.join(root, '404.html')) ? readFileSync(path.join(root, '404.html')) : 'not found');
      return;
    }

    res.setHeader('content-type', TYPES[path.extname(file)] ?? 'application/octet-stream');
    res.end(readFileSync(file));
  });

  await new Promise<void>((resolve) => server.listen(port, host, resolve));

  const address = server.address();

  return { server, origin: `http://${host}:${typeof address === 'object' && address ? address.port : port}/` };
};

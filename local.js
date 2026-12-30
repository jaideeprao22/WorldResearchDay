import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createApp} from './lib/app.js';

const types={css:'text/css',js:'text/javascript',woff2:'font/woff2',webp:'image/webp',svg:'image/svg+xml',txt:'text/plain'};
export function localServer(options) {
  const app=createApp(options);
  return createServer(async(req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname;
    if (!/^\/assets\/[a-zA-Z0-9._-]+$/.test(path)) return app(req,res);
    try {
      const data=await readFile(new URL('./public'+path,import.meta.url));
      res.setHeader('Content-Type',types[path.split('.').pop()]||'application/octet-stream');
      res.setHeader('Content-Length',data.length);
      res.end(data);
    } catch {
      res.statusCode=404;
      res.end();
    }
  });
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  localServer().listen(Number(process.env.PORT||3000),'0.0.0.0');
}

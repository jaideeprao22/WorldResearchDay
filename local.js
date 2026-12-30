import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createApp} from './lib/app.js';

const types={css:'text/css',js:'text/javascript',woff2:'font/woff2',webp:'image/webp',mp4:'video/mp4',svg:'image/svg+xml',txt:'text/plain'};
export function localServer(options) {
  const app=createApp(options);
  return createServer(async(req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname;
    if (!/^\/assets\/[a-zA-Z0-9._-]+$/.test(path)) return app(req,res);
    try {
      const data=await readFile(new URL('./public'+path,import.meta.url));
      res.setHeader('Content-Type',types[path.split('.').pop()]||'application/octet-stream');
      // Match the single byte ranges browsers use to seek in a video on Vercel.
      if (path.endsWith('.mp4')) {
        res.setHeader('Accept-Ranges','bytes');
        const range=req.method==='GET' && req.headers.range?.match(/^bytes=(\d*)-(\d*)$/i);
        if (range && (range[1] || range[2])) {
          const last=data.length-1;
          const start=range[1] ? Number(range[1]) : Math.max(0,data.length-Number(range[2]));
          const end=range[1] && range[2] ? Math.min(last,Number(range[2])) : last;
          if (start>end) {
            res.writeHead(416,{'Content-Range':'bytes */'+data.length});
            return res.end();
          }
          res.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${data.length}`,'Content-Length':end-start+1});
          return res.end(data.subarray(start,end+1));
        }
      }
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

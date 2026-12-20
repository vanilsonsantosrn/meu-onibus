// Local integration preview. Never used by Cloudflare or deployed.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createDB} from './d1-adapter.js';
import worker from '../src/worker.js';
const DB=createDB(),port=Number(process.env.PORT||8788),origin='http://localhost:'+port;
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const ASSETS={async fetch(req){const pathname=new URL(req.url).pathname;try{const name=pathname==='/'?'index.html':pathname.slice(1);const path=resolve('public',name);if(!path.startsWith(resolve('public')+'/'))return new Response('Not found',{status:404});return new Response(await readFile(path),{headers:{'content-type':types[extname(path)]||'application/octet-stream'}})}catch{return new Response('Not found',{status:404})}}};
const env={DB,ASSETS,ADMIN_PASSWORD:'local-test-password-2026'};
http.createServer(async(req,res)=>{try{const chunks=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks);const r=await worker.fetch(new Request(origin+req.url,{method:req.method,headers:req.headers,body:body.length?body:undefined}),env);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch(e){res.writeHead(500);res.end(String(e))}}).listen(port,'127.0.0.1',()=>console.log('Local preview at '+origin));

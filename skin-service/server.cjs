'use strict';
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');

const PORT=Number(process.env.PORT||8787),DATA=path.resolve(process.env.SKIN_DATA_DIR||path.join(__dirname,'data'));
const MAX_BYTES=256*1024,MAX_UPLOADS_PER_HOUR=30;
const ownersFile=path.join(DATA,'owners.json'),uploads=new Map(),locks=new Map();
const namePattern=/^[A-Za-z0-9_]{3,16}$/;
function reply(res,status,value,headers={}){res.writeHead(status,{'cache-control':'no-store','x-content-type-options':'nosniff',...headers});if(Buffer.isBuffer(value))res.end(value);else res.end(JSON.stringify(value));}
function safeNick(raw){try{const name=decodeURIComponent(raw);return namePattern.test(name)?name:null;}catch{return null;}}
function signature(data){return data.length>=24&&data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&data.toString('ascii',12,16)==='IHDR'&&data.readUInt32BE(16)===64&&data.readUInt32BE(20)===64;}
async function readOwners(){try{const value=JSON.parse(await fs.readFile(ownersFile,'utf8'));if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('owners.json inválido; recusando reivindicar skins sem os registros de propriedade.');return value;}catch(e){if(e.code==='ENOENT')return {};throw e;}}
async function writeAtomic(file,data){const temp=file+'.'+crypto.randomBytes(6).toString('hex')+'.tmp';await fs.writeFile(temp,data,{mode:0o600});await fs.rename(temp,file);}
function allowedUpload(req){const key=req.socket.remoteAddress||'unknown',now=Date.now();const previous=(uploads.get(key)||[]).filter(t=>now-t<3600000);if(previous.length>=MAX_UPLOADS_PER_HOUR)return false;previous.push(now);uploads.set(key,previous);return true;}
function withNickLock(key,work){const prior=locks.get(key)||Promise.resolve(),next=prior.catch(()=>{}).then(work);locks.set(key,next);return next.finally(()=>{if(locks.get(key)===next)locks.delete(key);});}
function tokenHash(value){return crypto.createHash('sha256').update(value).digest('hex');}
function matchesToken(provided,stored){if(typeof provided!=='string'||typeof stored!=='string')return false;return crypto.timingSafeEqual(Buffer.from(tokenHash(provided),'hex'),Buffer.from(stored,'hex'));}
async function body(req){const declared=Number(req.headers['content-length']||0);if(declared>MAX_BYTES)throw Object.assign(new Error('Skin muito grande.'),{status:413});const chunks=[];let total=0;for await(const chunk of req){total+=chunk.length;if(total>MAX_BYTES)throw Object.assign(new Error('Skin muito grande.'),{status:413});chunks.push(chunk);}return Buffer.concat(chunks,total);}
async function handle(req,res){
 const url=new URL(req.url,'http://localhost');
 if(req.method==='GET'&&url.pathname==='/health')return reply(res,200,{ok:true});
 const match=url.pathname.match(/^\/v1\/skins\/([^/]+)$/);if(!match)return reply(res,404,{error:'not_found'});
 const nick=safeNick(match[1]);if(!nick)return reply(res,400,{error:'invalid_nick'});
 const key=nick.toLowerCase(),file=path.join(DATA,key+'.png');
 if(req.method==='GET'){
  try{const image=await fs.readFile(file),etag='"'+crypto.createHash('sha256').update(image).digest('hex')+'"';if(req.headers['if-none-match']===etag){res.writeHead(304,{'etag':etag,'cache-control':'public, max-age=300'});return res.end();}return reply(res,200,image,{'content-type':'image/png','cache-control':'public, max-age=300','etag':etag});}catch(e){if(e.code==='ENOENT')return reply(res,404,{error:'skin_not_found'});throw e;}
 }
 if(req.method==='PUT')return withNickLock(key,async()=>{
  if(!allowedUpload(req))return reply(res,429,{error:'upload_rate_limit'});
  if(!/^image\/png(?:;|$)/i.test(String(req.headers['content-type']||'')))return reply(res,415,{error:'png_required'});
  const image=await body(req);if(!signature(image))return reply(res,400,{error:'skin_must_be_64x64_png'});
  const owners=await readOwners(),owner=owners[key],header=String(req.headers.authorization||'');
  let claimToken=null;
  if(owner){const supplied=header.startsWith('Bearer ')?header.slice(7):'';if(!matchesToken(supplied,owner.tokenHash))return reply(res,409,{error:'nick_claimed_on_another_device',message:'Este nick já tem uma chave de skin. Use o launcher que fez o primeiro envio.'});}
  else{claimToken=crypto.randomBytes(32).toString('hex');owners[key]={tokenHash:tokenHash(claimToken),displayName:nick,createdAt:new Date().toISOString()};}
  await fs.mkdir(DATA,{recursive:true});await writeAtomic(file,image);if(claimToken)await writeAtomic(ownersFile,JSON.stringify(owners,null,2)+'\n');
  return reply(res,200,{ok:true,claimToken});
 });
 if(req.method==='DELETE')return withNickLock(key,async()=>{
  const owners=await readOwners(),owner=owners[key],header=String(req.headers.authorization||''),supplied=header.startsWith('Bearer ')?header.slice(7):'';
  if(!owner||!matchesToken(supplied,owner.tokenHash))return reply(res,403,{error:'skin_owner_required'});
  await fs.rm(file,{force:true});return reply(res,200,{ok:true});
 });
 return reply(res,405,{error:'method_not_allowed'},{allow:'GET, PUT, DELETE'});
}
const server=http.createServer((req,res)=>{handle(req,res).catch(error=>{console.error('skin-service:',error.message);if(!res.headersSent)reply(res,error.status||500,{error:error.status?error.message:'internal_error'});else res.destroy();});});
server.listen(PORT,'0.0.0.0',()=>console.log('Zyon skin API listening on '+PORT+'; data='+DATA));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));

'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
const core=require('./core.cjs');
const LIMIT=256*1024,MAX_SKINS=30,ID=/^[a-f0-9]{24}$/;
const skinRoot=root=>path.join(root,'skins'),manifestFile=root=>path.join(skinRoot(root),'library.json');
function serviceUrl(value){
 if(!value)return '';
 const url=new URL(String(value).trim());
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw new Error('A API de skins precisa usar uma URL HTTPS pública sem credenciais.');
 return url.toString().replace(/\/+$/,'');
}
function validPng(bytes){
 return Buffer.isBuffer(bytes)&&bytes.length<=LIMIT&&bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR'&&bytes.readUInt32BE(16)===64&&bytes.readUInt32BE(20)===64;
}
async function load(root){
 try{
  const value=JSON.parse(await fs.readFile(manifestFile(root),'utf8'));
  if(value.schema!==1||!Array.isArray(value.items))throw new Error('A galeria de skins está inválida; o arquivo original foi preservado.');
  value.items=value.items.filter(x=>x&&ID.test(x.id)&&typeof x.name==='string');
  if(!value.items.some(x=>x.id===value.selectedId))value.selectedId=null;
  if(typeof value.claimToken!=='string'||!/^[a-f0-9]{64}$/.test(value.claimToken))value.claimToken='';
  return value;
 }catch(e){if(e.code==='ENOENT')return{schema:1,selectedId:null,claimToken:'',items:[]};throw e;}
}
async function save(root,value){await fs.mkdir(skinRoot(root),{recursive:true});await core.atomicWrite(manifestFile(root),JSON.stringify(value,null,2)+'\n');}
async function list(root,api){
 const value=await load(root),items=[];
 for(const item of value.items){
  try{const bytes=await fs.readFile(path.join(skinRoot(root),item.id+'.png'));if(validPng(bytes))items.push({id:item.id,name:item.name,preview:'data:image/png;base64,'+bytes.toString('base64')});}catch(e){if(e.code!=='ENOENT')throw e;}
 }
 return{items,selectedId:value.selectedId,serviceConfigured:!!serviceUrl(api)};
}
async function add(root,source){
 const stat=await fs.stat(source);if(!stat.isFile()||stat.size>LIMIT)throw new Error('A skin deve ser um arquivo PNG 64×64 de até 256 KB.');
 const bytes=await fs.readFile(source);if(!validPng(bytes))throw new Error('Escolha uma skin Minecraft PNG com resolução exata de 64×64.');
 const value=await load(root);if(value.items.length>=MAX_SKINS)throw new Error('A galeria aceita até '+MAX_SKINS+' skins.');
 const id=crypto.randomBytes(12).toString('hex'),base=path.basename(source,path.extname(source)).replace(/[\u0000-\u001f]/g,'').trim().slice(0,32)||'Skin';
 await core.atomicWrite(path.join(skinRoot(root),id+'.png'),bytes);value.items.push({id,name:base});if(!value.selectedId)value.selectedId=id;await save(root,value);
 return list(root,'');
}
async function select(root,id){if(typeof id!=='string'||!ID.test(id))throw new Error('Skin inválida.');const value=await load(root);if(!value.items.some(item=>item.id===id))throw new Error('Skin não encontrada.');value.selectedId=id;await save(root,value);return value;}
async function remove(root,id){
 if(typeof id!=='string'||!ID.test(id))throw new Error('Skin inválida.');const value=await load(root),before=value.items.length;value.items=value.items.filter(item=>item.id!==id);if(value.items.length===before)throw new Error('Skin não encontrada.');
 await fs.rm(path.join(skinRoot(root),id+'.png'),{force:true});if(value.selectedId===id)value.selectedId=value.items[0]?.id||null;await save(root,value);return value;
}
async function apply(root,instanceDir,api){
 const value=await load(root),destination=path.join(instanceDir,'config','zyon','active-skin.png'),endpoint=serviceUrl(api);
 if(value.selectedId){const file=path.join(skinRoot(root),value.selectedId+'.png'),bytes=await fs.readFile(file);if(!validPng(bytes))throw new Error('Skin selecionada inválida.');await core.atomicWrite(destination,bytes);}else await fs.rm(destination,{force:true});
 await core.atomicWrite(path.join(instanceDir,'config','zyon','skin-api.txt'),endpoint);
 return value.selectedId?value.items.find(x=>x.id===value.selectedId):null;
}
async function publish(root,nickname,api){
 const endpoint=serviceUrl(api),nick=String(nickname||'');
 if(!endpoint)return{published:false,reason:'service-not-configured'};
 if(!/^[A-Za-z0-9_]{3,16}$/.test(nick))return{published:false,reason:'invalid-nick'};
 const value=await load(root),selected=value.items.find(x=>x.id===value.selectedId);
 if(!selected&&!value.claimToken)return{published:false,reason:'no-selected-skin'};
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
 try{
  const url=endpoint+'/v1/skins/'+encodeURIComponent(nick),headers={};
  if(value.claimToken)headers.authorization='Bearer '+value.claimToken;
  let response;
  if(selected){headers['content-type']='image/png';response=await fetch(url,{method:'PUT',headers,body:await fs.readFile(path.join(skinRoot(root),selected.id+'.png')),signal:controller.signal});}
  else response=await fetch(url,{method:'DELETE',headers,signal:controller.signal});
  let result={};try{result=await response.json();}catch{}
  if(!response.ok)throw new Error(result.message||'API de skins retornou HTTP '+response.status+'.');
  if(result.claimToken&&/^[a-f0-9]{64}$/.test(result.claimToken)){value.claimToken=result.claimToken;await save(root,value);}
  return{published:!!selected,reason:selected?'ok':'removed'};
 }finally{clearTimeout(timer);}
}
module.exports={list,add,select,remove,apply,publish,serviceUrl};

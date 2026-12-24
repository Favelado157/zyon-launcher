'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const core=require('./core.cjs');
const CAPES=[
 {id:'aurora',name:'Aurora',colors:['#092d54','#26bde1','#d4fbff'],pattern:'chevron'},
 {id:'cherry',name:'Flor de cerejeira',colors:['#6e214c','#f28eb4','#ffe6f3'],pattern:'petal'},
 {id:'ender',name:'Olho do End',colors:['#211b3b','#9c5cff','#e3d7ff'],pattern:'eye'},
 {id:'nether',name:'Brasa do Nether',colors:['#511e24','#ee603b','#ffc064'],pattern:'ember'},
 {id:'diamond',name:'Diamante',colors:['#064c66','#36d9ed','#d9ffff'],pattern:'gem'},
 {id:'emerald',name:'Esmeralda',colors:['#07583e','#43da92','#d1ffe3'],pattern:'gem'},
 {id:'creeper',name:'Creeper',colors:['#164d32','#63d45e','#d8ff9b'],pattern:'pixel'},
 {id:'ocean',name:'Mar profundo',colors:['#082c55','#198ee8','#a9edff'],pattern:'wave'},
 {id:'redstone',name:'Redstone',colors:['#48191d','#ec3d52','#ffb1a4'],pattern:'circuit'},
 {id:'sunset',name:'Pôr do sol',colors:['#4e285d','#f27d4f','#ffd47b'],pattern:'stripes'},
 {id:'ice',name:'Gelo',colors:['#315473','#b5eeff','#f4ffff'],pattern:'snow'},
 {id:'zyon-neon',name:'Zyon Neon',colors:['#071d37','#1285d7','#4cecff'],pattern:'zyon'}
];
const file=(root)=>path.join(root,'capes','selection.json');
function byId(id){return CAPES.find(c=>c.id===id)||null;}
function preview(cape){
 const [base,a,b]=cape.colors;
 const common='<rect x="0" y="0" width="64" height="80" rx="7" fill="'+base+'"/><path d="M10 8h44v55L32 77 10 63Z" fill="'+a+'"/>';
 const patterns={
  chevron:'<path d="m10 18 22 16 22-16v13L32 47 10 31Zm0 24 22 16 22-16v12L32 70 10 54Z" fill="'+b+'"/>',
  petal:'<path d="M32 21c-9-13-20 1 0 18 20-17 9-31 0-18Zm-14 18C1 32 2 51 28 50c-6 24 12 27 12 0 24 2 25-17 0-11-2-23-20-23-18 0Z" fill="'+b+'"/>',
  eye:'<path d="M12 40q20-25 40 0-20 25-40 0Z" fill="'+b+'"/><circle cx="32" cy="40" r="8" fill="'+base+'"/><circle cx="32" cy="40" r="4" fill="#fff"/>',
  ember:'<path d="M31 64c-18-10-7-20-2-34 2 8 7 10 7 15 6-7 9-13 7-22 18 17 15 34-1 42Z" fill="'+b+'"/>',
  gem:'<path d="m32 15 18 16-5 27-13 10-13-10-5-27Z" fill="'+b+'"/><path d="m32 15 1 53-14-10-5-27Z" fill="#fff" opacity=".24"/>',
  pixel:'<path d="M20 24h8v8h8v-8h8v8h-8v8h8v8h-8v-8h-8v8h-8v-8h8v-8h-8Z" fill="'+b+'"/>',
  wave:'<path d="M10 30q11-13 22 0t22 0v12q-11 13-22 0T10 42Zm0 22q11-13 22 0t22 0v9L32 77 10 63Z" fill="'+b+'"/>',
  circuit:'<path d="M16 24h13v11h14v12H31V36H16Zm23 27h9v11h-9Zm-21-1h9v11h-9Z" fill="'+b+'"/><circle cx="16" cy="24" r="3" fill="#fff"/><circle cx="43" cy="47" r="3" fill="#fff"/>',
  stripes:'<path d="M10 17h44v8H10Zm0 17h44v8H10Zm0 17h44v8H10Z" fill="'+b+'"/>',
  snow:'<path d="M32 20v38M15 29l34 20M49 29 15 49M27 22l5 5 5-5m-10 34 5-5 5 5M17 36l7-1-2-7m25 13-7-1 2-7M17 43l7 1-2 7m25-8-7 1 2 7" stroke="'+b+'" stroke-width="4" fill="none"/>',
  zyon:'<path d="M18 22h30v7L28 51h20v9H17v-7l20-22H18Z" fill="'+b+'"/><path d="M10 8h44v55L32 77 10 63Z" fill="none" stroke="#e7fbff" opacity=".45" stroke-width="2"/>'
 };
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 80">'+common+(patterns[cape.pattern]||'')+'</svg>');
}
async function read(root){
 try{const value=JSON.parse(await fs.readFile(file(root),'utf8'));if(value.schema!==1)throw new Error('Seleção de capa inválida.');return value;}
 catch(e){if(e.code==='ENOENT')return{schema:1,selectedId:''};throw e;}
}
async function list(root){const value=await read(root);return{items:CAPES.map(c=>({id:c.id,name:c.name,preview:preview(c)})),selectedId:byId(value.selectedId)?.id||''};}
async function select(root,id){
 if(id!==''&&!byId(id))throw new Error('Capa da coleção não encontrada.');
 const target=file(root);await fs.mkdir(path.dirname(target),{recursive:true});await core.atomicWrite(target,JSON.stringify({schema:1,selectedId:id})+'\n');return list(root);
}
async function apply(root,instanceDir){
 const value=await read(root),selected=byId(value.selectedId),target=path.join(instanceDir,'config','zyon','active-cape.txt');
 if(selected)await core.atomicWrite(target,selected.id+'\n');else await fs.rm(target,{force:true});
 return selected;
}
module.exports={list,select,apply,CAPES};

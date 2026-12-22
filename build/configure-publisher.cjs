'use strict';
const fs=require('node:fs'),path=require('node:path'),{normalizeRepository}=require('../updates.cjs');
function publisherConfiguration(repository){const repo=normalizeRepository(repository);if(!repo)throw Error('Informe usuario/repositorio.');return{githubRepository:repo};}
function normalizeSkinService(value){if(!value)return '';const url=new URL(String(value).trim());if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('ZYON_SKIN_SERVICE_URL deve ser uma URL HTTPS sem credenciais.');return url.toString().replace(/\\/+$/,'');}
if(require.main===module){const a=process.argv.slice(2),i=a.indexOf('--repository');const config=publisherConfiguration(i<0?'':a[i+1]),file=path.join(__dirname,'../release-config.json'),old=JSON.parse(fs.readFileSync(file));if(old.discordInvite)config.discordInvite=old.discordInvite;config.skinServiceUrl=process.env.ZYON_SKIN_SERVICE_URL?normalizeSkinService(process.env.ZYON_SKIN_SERVICE_URL):(old.skinServiceUrl||'');fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n');console.log('Canal de atualizacoes: '+config.githubRepository);}
module.exports={publisherConfiguration,normalizeSkinService};

'use strict';
const $ = id => document.getElementById(id);
let current,operation='',page='home',currentStep=-1,updateAvailable=null;
const steps=['minecraft','engine','java','client'],activity=[];
function toast(message,error=false){$('toastText').textContent=String(message);$('toast').classList.remove('hidden');$('toast').classList.toggle('error',error);}
async function call(name,...args){if(!window.zyon)throw Error('Abra o Zyon Client instalado.');const result=await window.zyon[name](...args);if(!result.ok)throw Error(result.error||'Não foi possível concluir.');return result.value;}
function showPage(next){page=next;for(const element of document.querySelectorAll('.page'))element.classList.toggle('hidden',element.id!=='page-'+next);for(const element of document.querySelectorAll('.nav'))element.classList.toggle('active',element.dataset.page===next);}
function applyBusy(){
 const busy=!!operation||!!current?.busy,running=!!current?.running,blocked=busy||running;
 for(const element of document.querySelectorAll('[data-pick],#memory,#saveAction,#prepareAction,#nicknameAction,#nicknameInput,#versionPicker,[data-profile]'))element.disabled=blocked;
 $('mainAction').disabled=blocked;$('launchAction').disabled=blocked||!current?.installed;
 $('installUpdateAction').disabled=blocked||!updateAvailable?.available;
 $('cancelAction').classList.toggle('hidden',!busy);$('updateCancel').classList.toggle('hidden',operation!=='update');
 $('playLabel').textContent=busy?'AGUARDE…':running?current.gameReady?'JOGANDO':'INICIANDO…':!current?.account?'SEU NICK':'JOGAR';
 if(busy)$('statusBadge').textContent={login:'Conectando sua conta',prepare:'Verificando e preparando',launch:'Verificando e iniciando',update:'Baixando atualização',version:'Selecionando versão'}[operation||current?.busyType]||'Aguarde…';
}
function render(state){
 current=state; renderSelection(); $('discordAction').disabled=!state.discordConfigured;$('discordAction').title=state.discordConfigured?'Abrir o servidor Discord do Zyon':'Convite do Discord em configuração';$('discordCaption').textContent=state.discordConfigured?'Entre para a comunidade':'Convite em configuração';
 $('statusBadge').textContent=state.running?state.gameReady?'Minecraft em execução':'Iniciando Minecraft…':!state.account?'Escolha seu nick':state.installed?'Arquivos preparados':'Prepare os arquivos';
 $('statusBadge').classList.toggle('ready',state.installed||state.running);$('installDot').classList.toggle('hidden',state.installed);
 $('appVersion').textContent='v'+state.version;$('currentVersion').textContent='v'+state.version;
 $('instancePath').value=state.instanceDir;$('minecraftPath').value=state.minecraftRoot;$('previousAction').classList.toggle('hidden',!state.previousInstanceDir);
 $('memory').max=state.maxMemoryGB;if(document.activeElement!==$('memory')){$('memory').value=state.memoryGB;$('memoryValue').textContent=state.memoryGB;}$('maxMemory').textContent=state.maxMemoryGB+' GB';
 $('heroStatus').textContent=state.running?state.gameReady?'Jogo em execução':'Iniciando Minecraft':!state.account?'Escolha seu nick':state.installed?'Pronto para jogar':'Sua próxima partida';
 $('heroHint').textContent=state.gameError|| (state.running?selected().label+' em execução.':state.account?'Perfil '+state.account.name+' · modo offline, sem login neste aplicativo.':state.profileError||'Digite seu nick para jogar offline.');
 $('accountName').textContent=state.account?state.account.name:'Seu nick offline';$('accountDescription').textContent=state.account?'Nick salvo neste PC. Servidores que exigem autenticação online precisam de uma sessão online válida.':state.profileError;
 if(document.activeElement!==$('nicknameInput'))$('nicknameInput').value=state.offlineNickname||'';
 $('prepareAction').textContent=state.installed?'Conferir arquivos locais':'Preparar arquivos';
 if(state.installed&&!operation)progress({step:'done',percent:100,message:'Arquivos preparados. Pronto para jogar offline.'},false);
 renderUpdate(state.update||updateAvailable,state.updateMessage);applyBusy();
}
function progress(value, record = true) {
  if (value.finished) return;
  if (typeof value.percent === 'number') { const percent = Math.max(0, Math.min(100, value.percent)); $('progressPercent').textContent = percent + '%'; $('progressFill').style.width = percent + '%'; }
  if (value.message) {
    $('progressMessage').textContent = value.message;
    if (record) { activity.push(value.message); if (activity.length > 8) activity.shift(); $('activity').textContent = activity.join('\n'); }
  }
  if (value.step) currentStep = value.step === 'done' ? 4 : steps.indexOf(value.step);
  for (const [index, name] of steps.entries()) {
    const element = document.querySelector('[data-step="' + name + '"]');
    element.classList.toggle('current', index === currentStep); element.classList.toggle('complete', index < currentStep);
    element.querySelector('.step-status').textContent = index < currentStep ? 'Concluído' : index === currentStep ? 'Preparando…' : 'Aguardando';
  }
}
function renderUpdate(value, message) {
  if (value) updateAvailable = value;
  $('updateDot').classList.toggle('hidden', !updateAvailable?.available);
  $('installUpdateAction').classList.toggle('hidden', !updateAvailable?.available);
  $('updateTitle').textContent = updateAvailable?.available ? 'Zyon ' + updateAvailable.version + ' está disponível' : current?.updatesConfigured ? 'Seu canal de atualizações' : 'Canal aguardando configuração';
  $('updateDescription').textContent = message || updateAvailable?.error || updateAvailable?.message || 'O publicador precisa definir o repositório para ativar os avisos.';
  $('releaseNotes').textContent = updateAvailable?.available ? updateAvailable.notes || 'Melhorias e correções nesta versão.' : '';
  if (value?.openPage) showPage('updates');
}
async function refresh() { render(await call('state')); }

function renderSkins(value){
 const list=$('skinList'),empty=$('skinEmpty'),notice=$('skinSharingNote');
 if(!list||!empty||!notice)return;
 const zyon=selected().kind==='zyon';
 notice.classList.toggle('local',!value.serviceConfigured);
 notice.textContent=!zyon
  ?'As skins só são aplicadas no Zyon Client 1.8.9. Selecione essa instalação na barra inferior.'
  :value.serviceConfigured
   ?'Skin selecionada será publicada pelo nick ao iniciar o Zyon Client. Jogadores Zyon conectados poderão carregá-la.'
   :'A API online ainda não está configurada. Suas skins ficam salvas neste PC e a selecionada será aplicada no seu jogo.';
 list.replaceChildren();
 for(const skin of value.items){
  const card=document.createElement('article');card.className='skin-card'+(skin.id===value.selectedId?' selected':'');
  const top=document.createElement('div');top.className='skin-card-top';
  const name=document.createElement('strong');name.className='skin-card-name';name.textContent=skin.name;
  top.append(name);
  if(skin.id===value.selectedId){const badge=document.createElement('span');badge.className='skin-selected-badge';badge.textContent='SELECIONADA';top.append(badge);}
  const stage=document.createElement('div');stage.className='skin-preview-wrap';
  const image=document.createElement('img');image.className='skin-preview';image.src=skin.preview;image.alt='Textura da skin '+skin.name;stage.append(image);
  const actions=document.createElement('div');actions.className='skin-card-actions';
  const select=document.createElement('button');select.className=skin.id===value.selectedId?'secondary':'primary';select.textContent=skin.id===value.selectedId?'Em uso':'Usar';select.dataset.skinAction='select';select.dataset.skinId=skin.id;select.disabled=skin.id===value.selectedId;
  const remove=document.createElement('button');remove.className='secondary';remove.textContent='Remover';remove.dataset.skinAction='remove';remove.dataset.skinId=skin.id;
  actions.append(select,remove);card.append(top,stage,actions);list.append(card);
 }
 empty.classList.toggle('hidden',value.items.length>0);
}
async function refreshSkins(){renderSkins(await call('skins'));}

function renderCapes(value){
 const list=$('capeList'),empty=$('capeEmpty');if(!list||!empty)return;
 list.replaceChildren();
 for(const cape of value.items){
  const card=document.createElement('article');card.className='skin-card'+(cape.id===value.selectedId?' selected':'');
  const top=document.createElement('div');top.className='skin-card-top';
  const name=document.createElement('strong');name.className='skin-card-name';name.textContent=cape.name;top.append(name);
  if(cape.id===value.selectedId){const badge=document.createElement('span');badge.className='skin-selected-badge';badge.textContent='EM USO';top.append(badge);}
  const stage=document.createElement('div');stage.className='skin-preview-wrap';
  const image=document.createElement('img');image.className='skin-preview';image.src=cape.preview;image.alt='Prévia da capa '+cape.name;stage.append(image);
  const actions=document.createElement('div');actions.className='skin-card-actions';
  const select=document.createElement('button');select.className=cape.id===value.selectedId?'secondary':'primary';select.textContent=cape.id===value.selectedId?'Em uso':'Usar';select.dataset.capeId=cape.id;select.disabled=cape.id===value.selectedId;
  actions.append(select);card.append(top,stage,actions);list.append(card);
 }
 empty.classList.toggle('hidden',value.items.length>0);
}
async function refreshCapes(){renderCapes(await call('capes'));}


async function run(kind, task) {
  if (operation) return;
  operation = kind; applyBusy();
  try { return await task(); }
  catch (error) { toast(error.message, true); if (['prepare', 'launch'].includes(kind)) $('progressMessage').textContent = error.message; }
  finally {
    operation = ''; try { await refresh(); } catch (error) { toast(error.message, true); }
    if (currentStep >= 0 && currentStep < 4) { const active = document.querySelector('.step.current .step-status'); if (active) active.textContent = 'Não concluído'; }
    applyBusy();
  }
}
function needProfile(){showPage('account');$('nicknameInput').focus();toast(current.profileError||'Escolha um nick antes de jogar.',true);}
async function prepare(){if(!current.account){needProfile();return;}showPage('install');currentStep=-1;await run('prepare',async()=>{await call('prepare');toast(selected().label+' preparado para jogar offline.');});}
async function play(){if(!current.account){needProfile();return;}if(!current.installed)showPage('install');await run('launch',async()=>{const started=await call('launch');if(started.gameError)throw Error(started.gameError);if(!started.gameReady)toast('Iniciando '+selected().label+'.');});}
document.addEventListener('click',async event=>{
 const button=event.target.closest('button');if(!button||button.disabled)return;
 try{
  if(button.dataset.window){const result=await call('windowAction',button.dataset.window);applyWindow(result);return;}
  if(button.dataset.profile){await chooseVersion(button.dataset.profile);return;}
  if(button.dataset.page){showPage(button.dataset.page);if(button.dataset.page==='versions')loadVersions().catch(()=>{});if(button.dataset.page==='skins')refreshSkins().catch(error=>toast(error.message,true));
refreshCapes().catch(error=>toast(error.message,true));if(button.dataset.page==='capes')refreshCapes().catch(error=>toast(error.message,true));return;}
  if(button.dataset.capeId){renderCapes(await call('capeSelect',button.dataset.capeId));toast('Capa selecionada. Ela será aplicada ao abrir o Zyon Client.');return;}
  if(button.dataset.skinAction){
   if(button.dataset.skinAction==='select'){renderSkins(await call('skinSelect',button.dataset.skinId));toast('Skin selecionada para a próxima abertura do Zyon Client.');}
   else if(button.dataset.skinAction==='remove'){renderSkins(await call('skinRemove',button.dataset.skinId));toast('Skin removida da galeria.');}
   return;
  }
  if(button.dataset.pick){render(await call('pick',button.dataset.pick));return;}
  switch(button.dataset.action){
   case 'skin-add':renderSkins(await call('skinAdd'));toast('Skin salva na galeria.');break;
   case 'refresh-versions':await loadVersions(true);break;
   case 'primary':await play();break;
   case 'prepare':await prepare();break;
   case 'launch':await play();break;
   case 'nickname':render(await call('nickname',$('nicknameInput').value));toast('Nick salvo. Pronto para jogar offline.');break;
   case 'cancel':await call('cancel');toast('Cancelando…');break;
   case 'folder':await call('folder','instance');break;
   case 'previous':await call('folder','previous');break;
   case 'logs':await call('folder','logs');break;
   case 'discord':await call('external','discord');break;
   case 'official':await call('external','launcher');break;
   case 'save':render(await call('settings',{memoryGB:Number($('memory').value)}));toast('Memória salva.');break;
   case 'check-updates':$('checkUpdatesAction').disabled=true;try{const r=await call('checkUpdates');renderUpdate(r.update,r.message);}finally{$('checkUpdatesAction').disabled=false;}applyBusy();break;
   case 'install-update':showPage('updates');$('updateProgress').classList.remove('hidden');await run('update',()=>call('installUpdate'));break;
  }
 }catch(error){toast(error.message,true);}
});
$('nicknameInput').addEventListener('keydown',async event=>{if(event.key==='Enter'&&!event.isComposing&&!$('nicknameAction').disabled){event.preventDefault();$('nicknameAction').click();}});
$('memory').addEventListener('input',()=>{$('memoryValue').textContent=$('memory').value;});$('dismissToast').addEventListener('click',()=>$('toast').classList.add('hidden'));
window.zyon?.onProgress(progress);
window.zyon?.onEvent('game-state',value=>{if(current)current.running=value.running;refresh().catch(()=>{});if(value.error)toast(value.error,true);else if(value.ready)toast('Minecraft carregado.');});
window.zyon?.onEvent('update-state',value=>{renderUpdate(value,value.error);applyBusy();});window.zyon?.onEvent('update-download',value=>{$('updateProgress').textContent='Baixando atualização: '+(value.total?Math.floor(100*value.received/value.total):0)+'%';});
refresh().then(()=>loadVersions()).catch(error=>toast(error.message,true));
refreshSkins().catch(error=>toast(error.message,true));

let catalogProfiles=[{key:'zyon-1.8.9',kind:'zyon',id:'1.8.9',label:'Zyon Client 1.8.9'}],catalogLoading=null;
function selected(){return current?.selectedProfile||catalogProfiles[0];}
function note(profile){return profile.kind==='zyon'?'HUD + recursos do Zyon':'Minecraft Java · Vanilla';}
function available(){const list=[...catalogProfiles];if(current?.selectedProfile&&!list.some(p=>p.key===current.selectedProfile.key))list.push(current.selectedProfile);return list;}
function renderSelection(){
 const p=selected(),zyon=p.kind==='zyon';$('selectedVersionName').textContent=p.label;$('selectedVersionNote').textContent=note(p);$('installVersionLabel').textContent=p.id;
 $('profileNickname').textContent=current?.account?.name||'Escolher meu nick';$('profileInitials').textContent=(current?.account?.name||'Z').slice(0,2).toUpperCase();
 $('heroEdition').textContent=zyon?'✦  A EXPERIÊNCIA ZYON':'◇  MINECRAFT JAVA · '+p.id;
 $('editionDescription').textContent=zyon?'Um novo jeito de viver seus blocos favoritos. Seu HUD, seus recursos e o seu estilo.':'Seu mundo no Minecraft '+p.id+'. Uma instalação própria, pronta para suas aventuras.';
 $('heroSpecs').replaceChildren(...(zyon?['HUD PERSONALIZÁVEL','CLIENT INDEPENDENTE','SEU NICK']:['MUNDOS SEPARADOS','JAVA AUTOMÁTICO','VERSÃO '+p.id]).map(text=>{const span=document.createElement('span');span.textContent=text;return span;}));
 const folder=document.querySelector('[data-pick="instance"]');if(folder)folder.classList.toggle('hidden',!zyon);
 document.querySelector('[data-step="engine"] strong').textContent=zyon?'Zyon Client':'Bibliotecas do Minecraft';document.querySelector('[data-step="client"] strong').textContent=p.label;document.querySelector('[data-step="client"] p').textContent=zyon?'HUD, aba Xit e texturas de armadura incluídos.':'Minecraft Java vanilla, em uma pasta própria.';
 applyWindow({maximized:!!current?.windowMaximized});renderVersions();
}
function applyWindow(value){const max=!!value?.maximized,b=$('maximizeAction');b.setAttribute('aria-label',max?'Restaurar janela':'Maximizar');b.title=max?'Restaurar janela':'Maximizar';b.innerHTML=max?'<svg viewBox="0 0 16 16"><path d="M5 3h8v8M3 5h8v8H3Z"/></svg>':'<svg viewBox="0 0 16 16"><rect x="3.5" y="3.5" width="9" height="9"/></svg>';}
function renderVersions(){
 const active=selected().key;
 function option(p,card){const button=document.createElement('button');button.dataset.profile=p.key;button.disabled=!!operation||!!current?.busy||!!current?.running;
 if(card){const article=document.createElement('article');article.className='installation-card'+(p.key===active?' selected':'');const icon=document.createElement('span');icon.className='install-symbol';icon.textContent=p.kind==='zyon'?'Z':'◇';const copy=document.createElement('div'),h=document.createElement('h3'),sub=document.createElement('p');h.textContent=p.label;sub.textContent=note(p)+(p.latest?' · Mais recente':'');copy.append(h,sub);button.className='secondary';button.textContent=p.key===active?'Selecionada':'Selecionar';article.append(icon,copy,button);return article;}
 button.className='version-option'+(p.key===active?' selected':'');button.setAttribute('role','option');button.setAttribute('aria-selected',String(p.key===active));const icon=document.createElement('span');icon.className='version-symbol';icon.textContent=p.kind==='zyon'?'Z':'◇';const copy=document.createElement('span'),title=document.createElement('strong'),sub=document.createElement('small'),tick=document.createElement('span');title.textContent=p.label;sub.textContent=note(p)+(p.latest?' · Mais recente':'');copy.append(title,sub);tick.className='version-tick';tick.textContent=p.key===active?'✓':'';button.append(icon,copy,tick);return button;
 }
 const q=$('versionSearch').value.toLowerCase(),iq=$('installationsSearch').value.toLowerCase(),profiles=available();$('versionList').replaceChildren(...profiles.filter(p=>p.label.toLowerCase().includes(q)).map(p=>option(p,false)));$('installationList').replaceChildren(...profiles.filter(p=>p.label.toLowerCase().includes(iq)).map(p=>option(p,true)));$('catalogCount').textContent=profiles.length+' instalações disponíveis';
}
async function loadVersions(refresh=false){if(catalogLoading)return catalogLoading;const b=$('refreshVersionsAction');b.disabled=true;$('catalogCount').textContent='Carregando catálogo…';catalogLoading=(async()=>{try{const result=await call('versions',{refresh});catalogProfiles=result.profiles;$('catalogError').textContent=result.error||'';renderVersions();}catch(e){$('catalogError').textContent='Sem conexão com o catálogo. Você pode jogar as instalações já preparadas.';renderVersions();}finally{b.disabled=false;catalogLoading=null;}})();return catalogLoading;}
function closeVersions(){const wasOpen=!$('versionPanel').classList.contains('hidden');$('versionPanel').classList.add('hidden');$('versionPicker').setAttribute('aria-expanded','false');if(wasOpen)$('versionPicker').focus();}
async function chooseVersion(key){if(operation||current?.busy||current?.running)return;await run('version',async()=>{render(await call('selectVersion',key));closeVersions();showPage('home');toast(selected().label+' selecionado.');});}
$('versionPicker').addEventListener('click',()=>{const open=$('versionPanel').classList.contains('hidden');$('versionPanel').classList.toggle('hidden',!open);$('versionPicker').setAttribute('aria-expanded',String(open));if(open){$('versionSearch').value='';renderVersions();$('versionSearch').focus();loadVersions().catch(()=>{});}});
$('closeVersionPanel').addEventListener('click',closeVersions);$('versionSearch').addEventListener('input',renderVersions);$('installationsSearch').addEventListener('input',renderVersions);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeVersions();});document.addEventListener('click',e=>{if(!e.target.closest('#versionPanel,#versionPicker'))closeVersions();});window.zyon?.onEvent('window-state',applyWindow);


// Neve natalina em canvas: limitada a 30 FPS e pausada quando a janela não está visível.
(function startChristmasSnow(){
 const canvas=document.getElementById('snowfall');
 if(!canvas||window.matchMedia('(prefers-reduced-motion: reduce)').matches){canvas?.remove();return;}
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx){canvas.remove();return;}
 let width=0,height=0,ratio=1,flakes=[],raf=0,lastFrame=0,running=false;
 const random=(min,max)=>min+Math.random()*(max-min);
 function resize(){
  const bounds=canvas.getBoundingClientRect();width=bounds.width;height=bounds.height;
  ratio=Math.min(window.devicePixelRatio||1,1.25);
  canvas.width=Math.max(1,Math.round(width*ratio));canvas.height=Math.max(1,Math.round(height*ratio));
  ctx.setTransform(ratio,0,0,ratio,0,0);
  const count=Math.min(68,Math.max(28,Math.round(width/20)));
  flakes=Array.from({length:count},()=>({x:random(0,width),y:random(0,height),r:random(.8,2.8),speed:random(.45,1.45),drift:random(-.22,.22),phase:random(0,Math.PI*2),opacity:random(.22,.62)}));
 }
 function draw(now){
  if(!running)return;
  raf=requestAnimationFrame(draw);
  if(now-lastFrame<33)return;
  lastFrame=now;ctx.clearRect(0,0,width,height);
  for(const flake of flakes){
   flake.y+=flake.speed;flake.x+=flake.drift+Math.sin(now*.0007+flake.phase)*.18;
   if(flake.y>height+flake.r){flake.y=-flake.r;flake.x=random(0,width);}
   if(flake.x<-flake.r)flake.x=width+flake.r;else if(flake.x>width+flake.r)flake.x=-flake.r;
   ctx.beginPath();ctx.arc(flake.x,flake.y,flake.r,0,Math.PI*2);
   ctx.fillStyle='rgba(226,246,255,'+(flake.opacity*(.86+.14*Math.sin(now*.001+flake.phase)))+')';ctx.fill();
  }
 }
 function start(){if(running)return;running=true;raf=requestAnimationFrame(draw);}
 function stop(){running=false;if(raf)cancelAnimationFrame(raf);ctx.clearRect(0,0,width,height);}
 resize();window.addEventListener('resize',resize,{passive:true});
 document.addEventListener('visibilitychange',()=>document.hidden?stop():start());start();
})();

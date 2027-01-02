'use strict';
const $ = id => document.getElementById(id);
let current,operation='',page='home',currentStep=-1,updateAvailable=null;
const startupStarted=performance.now();let startupFinished=false;
function finishStartup(){if(startupFinished)return;startupFinished=true;const splash=$('startupScreen'),wait=Math.max(0,900-(performance.now()-startupStarted));setTimeout(()=>{if(!splash)return;splash.classList.add('is-hidden');setTimeout(()=>splash.remove(),700);},wait);}
const steps=['minecraft','engine','java','client'],activity=[];
function toast(message,error=false){$('toastText').textContent=String(message);$('toast').classList.remove('hidden');$('toast').classList.toggle('error',error);}
async function call(name,...args){if(!window.zyon)throw Error('Abra o Zyon Client instalado.');const result=await window.zyon[name](...args);if(!result.ok)throw Error(result.error||'Não foi possível concluir.');return result.value;}
function showPage(next){const target=$('page-'+next);if(!target)return;const previous=$('page-'+page);page=next;for(const element of document.querySelectorAll('.nav'))element.classList.toggle('active',element.dataset.page===next);if(previous&&previous!==target&&!previous.classList.contains('hidden')){previous.classList.remove('page-transition-in');previous.classList.add('page-transition-out');setTimeout(()=>{if(page!==previous.id.slice(5))previous.classList.add('hidden');previous.classList.remove('page-transition-out');},155);}target.classList.remove('hidden','page-transition-out','page-transition-in');void target.offsetWidth;target.classList.add('page-transition-in');setTimeout(()=>target.classList.remove('page-transition-in'),430);}
function applyBusy(){
 const busy=!!operation||!!current?.busy,running=!!current?.running,blocked=busy||running;
 for(const element of document.querySelectorAll('[data-pick],#memory,#saveAction,#prepareAction,#nicknameAction,#nicknameInput,#versionPicker,[data-profile]'))element.disabled=blocked;
 $('mainAction').disabled=blocked;$('launchAction').disabled=blocked||!current?.installed;
 $('installUpdateAction').disabled=blocked||!updateAvailable?.available;
 $('cancelAction').classList.toggle('hidden',!busy);$('updateCancel').classList.toggle('hidden',operation!=='update');
 $('playLabel').textContent=busy?'AGUARDE…':running?current.gameReady?'JOGANDO':'INICIANDO…':!current?.account?'SEU NICK':'JOGAR';
 if(busy)$('statusBadge').textContent={login:'Conectando sua conta',prepare:'Verificando e preparando',launch:'Verificando e iniciando',update:'Baixando atualização',version:'Selecionando versão'}[operation||current?.busyType]||'Aguarde…';
}
let themeBackgroundPreviewKey='',themeAnimationPreviewKey='';
function setAccent(color){if(/^#[0-9a-f]{6}$/i.test(color||'')){document.documentElement.style.setProperty('--accent',color.toUpperCase());document.documentElement.style.setProperty('--cyan',color.toUpperCase());}}
function applyPersonalization(theme={}){
 const accent=/^#[0-9a-f]{6}$/i.test(theme.accent||'')?theme.accent:'#1AB4FF';setAccent(accent);
 const colorInput=$('themeAccent');if(colorInput&&document.activeElement!==colorInput)colorInput.value=accent;
 const animation=theme.animation==='snow'?'flow':(theme.animation||'flow');
 document.querySelectorAll('[data-animation]').forEach(button=>button.classList.toggle('selected',button.dataset.animation===animation));
 setLauncherAnimation(animation);
 const backgroundKey=[theme.backgroundPath||'',theme.backgroundRevision||0].join('|'),animationKey=[theme.animationPath||'',theme.animationRevision||0].join('|');
 if(backgroundKey===themeBackgroundPreviewKey&&animationKey===themeAnimationPreviewKey)return;
 const updateBackground=backgroundKey!==themeBackgroundPreviewKey,updateAnimation=animationKey!==themeAnimationPreviewKey;
 themeBackgroundPreviewKey=backgroundKey;themeAnimationPreviewKey=animationKey;
 call('themePreview').then(preview=>{
  if(updateBackground&&themeBackgroundPreviewKey===backgroundKey)$('worldArt').src=preview.background?.dataUrl||'../assets/hero.jpg';
  if(updateAnimation&&themeAnimationPreviewKey===animationKey){const video=$('customAnimationVideo'),image=$('customAnimationImage');video.pause();video.removeAttribute('src');image.removeAttribute('src');video.classList.add('hidden');image.classList.add('hidden');if(theme.animation==='custom'&&preview.animation?.dataUrl){if(preview.animation.kind==='image'){image.src=preview.animation.dataUrl;image.classList.remove('hidden');}else{video.src=preview.animation.dataUrl;video.classList.remove('hidden');video.play().catch(()=>{});}}}
 }).catch(()=>{});
}
function render(state){
 current=state; applyPersonalization(state.theme||{}); renderSelection(); $('discordAction').disabled=!state.discordConfigured;$('discordAction').title=state.discordConfigured?'Abrir o servidor Discord do Zyon':'Convite do Discord em configuração';$('discordCaption').textContent=state.discordConfigured?'Entre para a comunidade':'Convite em configuração';
 $('statusBadge').textContent=state.running?state.gameReady?'Minecraft em execução':'Iniciando Minecraft…':!state.account?'Escolha seu nick':state.installed?'Arquivos preparados':'Prepare os arquivos';
 $('statusBadge').classList.toggle('ready',state.installed||state.running);$('installDot').classList.toggle('hidden',state.installed);
 $('appVersion').textContent='v'+state.version;$('currentVersion').textContent='v'+state.version;
 if($('instancePath'))$('instancePath').value=state.instanceDir;$('minecraftPath').value=state.minecraftRoot;$('previousAction').classList.toggle('hidden',!state.previousInstanceDir);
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
  if(button.dataset.animation){const theme={...current.theme,animation:button.dataset.animation};render(await call('settings',{memoryGB:current.memoryGB,theme}));toast('Animação atualizada.');return;}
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
   case 'theme-background':render(await call('themeBackground'));toast('Imagem aplicada no Launcher e no Zyon Client.');break;
   case 'theme-background-clear':render(await call('themeBackgroundClear'));toast('Fundo padrão restaurado.');break;
   case 'theme-animation-file':render(await call('themeAnimationFile'));toast('Animação do PC selecionada.');break;
   case 'theme-animation-clear':render(await call('themeAnimationClear'));toast('Animação salva removida.');break;
   case 'theme-reset':render(await call('settings',{memoryGB:current.memoryGB,theme:{accent:'#1AB4FF',backgroundPath:'',animation:'flow',animationPath:''}}));toast('Personalização padrão restaurada.');break;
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
refresh().then(()=>{finishStartup();loadVersions().catch(error=>toast(error.message,true));}).catch(error=>{finishStartup();toast(error.message,true);});
refreshSkins().catch(error=>toast(error.message,true));

// Cursor neon local ao Launcher; não envia nem captura entrada do jogo.
const virtualCursor=$('virtualCursor');document.documentElement.classList.add('has-virtual-cursor');
document.addEventListener('mousemove',event=>{if(!virtualCursor)return;virtualCursor.style.transform=`translate3d(${event.clientX}px,${event.clientY}px,0)`;virtualCursor.classList.add('visible');});
document.addEventListener('mouseleave',()=>virtualCursor?.classList.remove('visible'));
document.addEventListener('mouseenter',()=>virtualCursor?.classList.add('visible'));
document.addEventListener('pointerdown',()=>virtualCursor?.classList.add('pressed'));
document.addEventListener('pointerup',()=>virtualCursor?.classList.remove('pressed'));
window.addEventListener('blur',()=>virtualCursor?.classList.remove('visible','pressed'));

let catalogProfiles=[{key:'zyon-1.8.9',kind:'zyon',id:'1.8.9',label:'Zyon Client 1.8.9'}],catalogLoading=null;
function selected(){return current?.selectedProfile||catalogProfiles[0];}
function note(profile){return profile.kind==='zyon'?'HUD + recursos do Zyon':profile.kind==='forge'?'Forge + mods · pasta .minecraft':'Minecraft Java · Vanilla';}
function available(){const list=[...catalogProfiles];if(current?.selectedProfile&&!list.some(p=>p.key===current.selectedProfile.key))list.push(current.selectedProfile);return list;}
function renderSelection(){
 const p=selected(),zyon=p.kind==='zyon';$('selectedVersionName').textContent=p.label;$('selectedVersionNote').textContent=note(p);$('installVersionLabel').textContent=p.id;
 $('profileNickname').textContent=current?.account?.name||'Escolher meu nick';$('profileInitials').textContent=(current?.account?.name||'Z').slice(0,2).toUpperCase();
 $('heroEdition').textContent=zyon?'✦  A EXPERIÊNCIA ZYON':p.kind==='forge'?'◇  MINECRAFT FORGE · '+p.gameVersion:'◇  MINECRAFT JAVA · '+p.id;
 $('editionDescription').textContent=zyon?'Um novo jeito de viver seus blocos favoritos. Seu HUD, seus recursos e o seu estilo.':p.kind==='forge'?'Forge '+p.gameVersion+' com suporte a mods na pasta .minecraft.':'Seu mundo no Minecraft '+p.id+'. Pronto para suas aventuras.';
 $('heroSpecs').replaceChildren(...(zyon?['HUD PERSONALIZÁVEL','CLIENT INDEPENDENTE','SEU NICK']:p.kind==='forge'?['FORGE','PASTA .MINECRAFT','MODS LOCAIS']:['PASTA .MINECRAFT','JAVA AUTOMÁTICO','VERSÃO '+p.id]).map(text=>{const span=document.createElement('span');span.textContent=text;return span;}));
 const folder=document.querySelector('[data-pick="instance"]');if(folder)folder.classList.toggle('hidden',!zyon);
 document.querySelector('[data-step="engine"] strong').textContent=zyon?'Zyon Client':p.kind==='forge'?'Forge + bibliotecas':'Bibliotecas do Minecraft';document.querySelector('[data-step="client"] strong').textContent=p.label;document.querySelector('[data-step="client"] p').textContent=zyon?'HUD, recursos e texturas de armadura incluídos.':p.kind==='forge'?'Mods carregados da pasta .minecraft/mods.':'Minecraft Java vanilla, na pasta .minecraft.';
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

let animationMode='flow',animationRaf=0,animationParticles=[],animationWidth=0,animationHeight=0,animationRatio=1,animationResize=null;
function setLauncherAnimation(mode){
 const canvas=$('ambientMotion');if(!canvas)return;
 const allowed=['flow','particles','aurora','custom'];mode=allowed.includes(mode)?mode:'flow';const leavingCustom=animationMode==='custom'&&mode!=='custom';if(mode===animationMode&&((mode==='custom')||animationRaf))return;animationMode=mode;
 if(leavingCustom){const video=$('customAnimationVideo'),image=$('customAnimationImage');video.pause();video.removeAttribute('src');image.removeAttribute('src');video.classList.add('hidden');image.classList.add('hidden');}
 if(animationRaf){cancelAnimationFrame(animationRaf);animationRaf=0;}
 if(mode==='custom'||window.matchMedia('(prefers-reduced-motion: reduce)').matches){const context=canvas.getContext('2d');context?.clearRect(0,0,canvas.width,canvas.height);return;}
 const context=canvas.getContext('2d',{alpha:true});if(!context)return;
 const random=(min,max)=>min+Math.random()*(max-min);
 function resize(){const box=canvas.getBoundingClientRect();animationWidth=box.width;animationHeight=box.height;animationRatio=Math.min(window.devicePixelRatio||1,1.25);canvas.width=Math.max(1,Math.round(animationWidth*animationRatio));canvas.height=Math.max(1,Math.round(animationHeight*animationRatio));context.setTransform(animationRatio,0,0,animationRatio,0,0);const amount=Math.min(72,Math.max(30,Math.round(animationWidth/19)));animationParticles=Array.from({length:amount},()=>({x:random(0,animationWidth),y:random(0,animationHeight),r:random(1,3),speed:random(.35,1.25),phase:random(0,6.28),opacity:random(.25,.7)}));}
 resize();let last=0;
 function draw(now){if(document.hidden){animationRaf=0;return;}animationRaf=requestAnimationFrame(draw);if(now-last<33)return;last=now;context.clearRect(0,0,animationWidth,animationHeight);
  if(mode==='flow'){
   const color=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#1ab4ff';
   for(const p of animationParticles){p.y-=p.speed*.68;p.x+=Math.sin(now*.0005+p.phase)*.7;if(p.y< -8){p.y=animationHeight+8;p.x=random(0,animationWidth);}const length=10+p.r*7;context.globalAlpha=p.opacity*.7;context.strokeStyle=color;context.lineWidth=Math.max(1,p.r*.7);context.beginPath();context.moveTo(p.x,p.y);context.lineTo(p.x-Math.sin(p.phase+now*.0007)*length,p.y+length);context.stroke();context.globalAlpha=p.opacity;context.fillStyle='#dff9ff';context.beginPath();context.arc(p.x,p.y,p.r*1.15,0,Math.PI*2);context.fill();}context.globalAlpha=1;
  }else if(mode==='particles'){
   const color=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#1ab4ff';
   for(let i=0;i<animationParticles.length;i++){const p=animationParticles[i];p.y-=p.speed*.45;p.x+=Math.sin(now*.00055+p.phase)*.48;if(p.y< -4){p.y=animationHeight+4;p.x=random(0,animationWidth);}for(let j=i+1;j<animationParticles.length;j++){const q=animationParticles[j],dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy);if(d<88){context.globalAlpha=(1-d/88)*.18;context.strokeStyle=color;context.beginPath();context.moveTo(p.x,p.y);context.lineTo(q.x,q.y);context.stroke();}}context.globalAlpha=p.opacity;context.fillStyle=color;context.beginPath();context.arc(p.x,p.y,p.r,0,Math.PI*2);context.fill();}context.globalAlpha=1;
  }else{
   const hue=(now*.012)%360;for(let band=0;band<3;band++){context.beginPath();for(let x=0;x<=animationWidth;x+=16){const y=animationHeight*.39+band*25+Math.sin(x*.006+now*.00035+band*1.3)*26+Math.sin(x*.002-now*.00025)*15;if(x===0)context.moveTo(x,y);else context.lineTo(x,y);}context.strokeStyle=`hsla(${(hue+band*38)%360},90%,65%,.17)`;context.lineWidth=34;context.shadowBlur=36;context.shadowColor=`hsla(${hue},90%,65%,.35)`;context.stroke();}context.shadowBlur=0;
  }
 }
 if(animationResize)window.removeEventListener('resize',animationResize);animationResize=resize;window.addEventListener('resize',animationResize,{passive:true});
 animationRaf=requestAnimationFrame(draw);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(animationRaf)cancelAnimationFrame(animationRaf);animationRaf=0;}else if(animationMode!=='custom')setLauncherAnimation(animationMode);});
$('themeAccent')?.addEventListener('input',event=>setAccent(event.target.value));
$('themeAccent')?.addEventListener('change',async event=>{try{const theme={...current.theme,accent:event.target.value};render(await call('settings',{memoryGB:current.memoryGB,theme}));toast('Cor sincronizada com o Zyon Client.');}catch(error){toast(error.message,true);setAccent(current?.theme?.accent||'#1AB4FF');}});

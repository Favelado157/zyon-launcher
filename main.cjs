'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const core = require('./core.cjs');
const game = require('./game.cjs');
const updates = require('./updates.cjs');
const edition = require('./edition.cjs');
const offline = require('./offline.cjs');
const versions = require('./versions.cjs');
const skinStore = require('./skins.cjs');
const capeStore = require('./capes.cjs');
const publisher = require('./release-config.json');
function discordInvite(value){
 if(!value)return '';try{const u=new URL(String(value).trim());if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)return '';
 const valid=u.hostname==='discord.gg'&&/^\/[A-Za-z0-9_-]{1,64}\/?$/.test(u.pathname)||u.hostname==='discord.com'&&/^\/invite\/[A-Za-z0-9_-]{1,64}\/?$/.test(u.pathname);return valid?u.toString():'';}catch{return '';}
}
const discordUrl=discordInvite(publisher.discordInvite);
app.setName('Zyon Launcher');
app.setPath('userData', path.join(app.getPath('appData'), 'ZyonLauncher'));
const root = app.getPath('userData');
const payload = app.isPackaged ? path.join(process.resourcesPath, 'payload') : path.join(__dirname, 'payload');
let window, config, controller, busy = false, busyType = '', gameChild = null, gameReady = false, gameError = '', lastUpdate = null, updateMessage = '', promptedVersion = '', updateTimer;
let logChain = Promise.resolve(), gameLogChain = Promise.resolve();
const lock = app.requestSingleInstanceLock();
if (!lock) app.quit();
app.on('second-instance', () => { if (window) { if (window.isMinimized()) window.restore(); window.focus(); } });
const defaults = () => ({
  instanceDir: path.join(app.getPath('home'), '.minecraft'), minecraftRoot: path.join(app.getPath('home'), '.minecraft'),
  memoryGB: 2, githubRepository: publisher.githubRepository || '',
  selectedVersion: versions.DEFAULT, edition: edition.EDITION, loginMode: 'nickname-offline', offlineNickname: '', previousInstanceDir: '',
  theme: { accent: '#1AB4FF', backgroundPath: '', animation: 'flow', animationPath: '', backgroundRevision: 0, animationRevision: 0 }
});
async function mergeGameFolder(source, destination) {
  if (!source || !path.isAbsolute(source)) return;
  const from = path.resolve(source), to = path.resolve(destination);
  if (from === to || core.inside(from, to) || core.inside(to, from)) return;
  for (const name of ['mods', 'resourcepacks', 'shaderpacks', 'saves', 'screenshots', 'config']) {
    const src = path.join(from, name), dest = path.join(to, name);
    let entries;
    try { entries = await fs.readdir(src, { withFileTypes: true }); } catch { continue; }
    await fs.mkdir(dest, { recursive: true });
    async function copyMissing(a, b, list) {
      for (const entry of list) {
        if (entry.isSymbolicLink()) continue;
        const input = path.join(a, entry.name), output = path.join(b, entry.name);
        if (entry.isDirectory()) { await fs.mkdir(output, { recursive: true }); await copyMissing(input, output, await fs.readdir(input, { withFileTypes: true })); }
        else if (entry.isFile()) { try { await fs.copyFile(input, output, require('node:fs').constants.COPYFILE_EXCL); } catch (error) { if (error.code !== 'EEXIST') throw error; } }
      }
    }
    await copyMissing(src, dest, entries);
  }
}
const themeDirectory = path.join(root, 'themes');
const animationPresets = new Set(['flow', 'particles', 'aurora', 'custom']);
function normalizeTheme(value = {}, fallback = defaults().theme) {
  const accent = /^#[0-9a-f]{6}$/i.test(value?.accent || '') ? value.accent.toUpperCase() : fallback.accent;
  const asset = (candidate, extensions) => {
    if (typeof candidate !== 'string' || !candidate || !path.isAbsolute(candidate)) return '';
    const resolved = path.resolve(candidate);
    return core.inside(themeDirectory, resolved) && extensions.includes(path.extname(resolved).toLowerCase()) ? resolved : '';
  };
  const backgroundPath = asset(value?.backgroundPath, ['.png', '.jpg', '.jpeg']);
  const animationPath = asset(value?.animationPath, ['.gif', '.mp4', '.webm']);
  const storedAnimation = value?.animation === 'snow' ? 'flow' : value?.animation;
  let animation = animationPresets.has(storedAnimation) ? storedAnimation : fallback.animation;
  if (animation === 'custom' && !animationPath) animation = 'flow';
  return { accent, backgroundPath, animation, animationPath, backgroundRevision: Number.isSafeInteger(value?.backgroundRevision) ? value.backgroundRevision : 0, animationRevision: Number.isSafeInteger(value?.animationRevision) ? value.animationRevision : 0 };
}
async function chooseThemeAsset(kind) {
  noOperation(false);
  const background = kind === 'background';
  const filters = background ? [{ name: 'Imagens', extensions: ['png', 'jpg', 'jpeg'] }] : [{ name: 'Animações', extensions: ['gif', 'mp4', 'webm'] }];
  const result = await dialog.showOpenDialog(window, { title: background ? 'Escolha o fundo do Zyon' : 'Escolha uma animação salva no PC', properties: ['openFile'], filters });
  if (result.canceled || !result.filePaths.length) return state();
  const source = path.resolve(result.filePaths[0]), extension = path.extname(source).toLowerCase();
  const allowed = background ? ['.png', '.jpg', '.jpeg'] : ['.gif', '.mp4', '.webm'];
  if (!allowed.includes(extension)) throw new Error('Formato de arquivo não suportado.');
  const info = await fs.stat(source);
  if (!info.isFile() || info.size > 32 * 1024 * 1024) throw new Error('O arquivo precisa ser menor que 32 MB.');
  await fs.mkdir(themeDirectory, { recursive: true });
  const property = background ? 'backgroundPath' : 'animationPath';
  const destination = path.join(themeDirectory, (background ? 'background' : 'animation') + extension);
  const previous = config.theme?.[property] || '';
  const sameFile = process.platform === 'win32' ? source.toLowerCase() === destination.toLowerCase() : source === destination;
  if (!sameFile) await fs.copyFile(source, destination);
  config.theme = normalizeTheme({ ...config.theme, [property]: destination, animation: background ? config.theme.animation : 'custom', backgroundRevision: (config.theme.backgroundRevision || 0) + (background ? 1 : 0), animationRevision: (config.theme.animationRevision || 0) + (background ? 0 : 1) }, config.theme);
  await saveConfig();
  if (previous && previous !== destination && core.inside(themeDirectory, previous)) await fs.rm(previous, { force: true }).catch(() => {});
  return state();
}
async function themeAssetData(file, kind) {
  if (!file || !core.inside(themeDirectory, file) || !await core.exists(file)) return null;
  const extension = path.extname(file).toLowerCase();
  const types = { '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.gif':'image/gif', '.mp4':'video/mp4', '.webm':'video/webm' };
  if (!types[extension]) return null;
  const info = await fs.stat(file);
  if (!info.isFile() || info.size > 32 * 1024 * 1024) return null;
  return { dataUrl: 'data:' + types[extension] + ';base64,' + (await fs.readFile(file)).toString('base64'), kind };
}
async function syncClientTheme(instanceDir) {
  const theme = normalizeTheme(config.theme);
  const directory = path.join(instanceDir, 'config', 'zyon');
  await fs.mkdir(directory, { recursive: true });
  let background = '';
  if (theme.backgroundPath && await core.exists(theme.backgroundPath)) {
    const extension = path.extname(theme.backgroundPath).toLowerCase();
    background = 'launcher-background' + extension;
    await fs.copyFile(theme.backgroundPath, path.join(directory, background));
  }
  const text = 'accent=' + theme.accent.slice(1) + '\nbackground=' + background + '\n';
  await core.atomicWrite(path.join(directory, 'launcher-theme.properties'), text);
}
async function log(message) {
  const line = `${new Date().toISOString()}  ${String(message).replaceAll(/[\r\n]/g, ' ')}\n`;
  logChain = logChain.then(async () => {
    await fs.mkdir(root, { recursive: true }); const file = path.join(root, 'launcher.log');
    if (await core.exists(file) && (await fs.stat(file)).size > 2 * 1024 * 1024) await fs.rename(file, file + '.previous').catch(() => {});
    await fs.appendFile(file, line);
  }).catch(() => {});
}
function notify(channel, value) { if (window && !window.isDestroyed()) window.webContents.send('zyon:' + channel, value); }
async function saveConfig(next = config) { await core.atomicWrite(path.join(root, 'config.json'), JSON.stringify(next, null, 2)); }
function noOperation(requireGameClosed = false) {
  if (busy) throw new Error('Aguarde a operação atual terminar ou cancele.');
  if (requireGameClosed && gameChild) throw new Error('Feche o Minecraft antes desta operação.');
}
async function state() {
  const context=versions.context(config,root);
  let installed = false;
  try {
    if(context.selected.kind==='vanilla'||context.selected.kind==='forge'){installed=!!await versions.readReady(context.stateRoot,context.instanceDir,config.minecraftRoot);}else{
    await edition.validateInstance(config.instanceDir, payload);
    const manifest = await core.readJson(path.join(payload, 'manifest.json'));
    const modFile = core.clientFile(config.instanceDir);
    const ready = await game.readReady(root, config.instanceDir, config.minecraftRoot);
    const java = await core.readJson(path.join(root, 'java.json'), {});
    installed = !!ready && typeof java.executable === 'string' && await core.exists(java.executable)
      && await core.exists(modFile) && core.digest(await fs.readFile(modFile)) === manifest.sha256;
    }
  } catch { installed = false; }
  const profile = await offline.profileStatus(config.offlineNickname);
  return { ...config, instanceDir:context.instanceDir, selectedProfile:context.selected, windowMaximized:!!window?.isMaximized?.(), installed, busy, busyType, running: !!gameChild, gameReady, gameError, version: app.getVersion(),
    maxMemoryGB: Math.max(1, Math.min(16, Math.floor(os.totalmem() / 1024 ** 3) - 2)), platform: process.platform,
    account: profile.profile, profileError: profile.error, offlinePreview: false,
    authConfigured: false, update: lastUpdate, updateMessage,
    updatesConfigured: !!config.githubRepository, discordConfigured: !!discordUrl, skinServiceConfigured: !!publisher.skinServiceUrl, profile: context.selected.label+' — offline', root };
}
function register(channel, handler) {
  ipcMain.handle('zyon:' + channel, async (event, ...args) => {
    if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) return { ok: false, error: 'Origem inválida.' };
    try { return { ok: true, value: await handler(...args) }; }
    catch (error) { const message = String(error.message || 'Não foi possível concluir a operação.'); await log(message); return { ok: false, error: message }; }
  });
}
async function prepareInstallation() {
  const context=versions.context(config,root);
  if(context.selected.kind==='vanilla'||context.selected.kind==='forge'){const prepared=await versions.readReady(context.stateRoot,context.instanceDir,config.minecraftRoot);if(prepared){notify('progress',{step:'done',percent:100,message:context.selected.label+' pronto para jogar.'});return;}if(context.selected.kind==='forge')await versions.prepareForge({root,profile:context.selected,instanceDir:context.instanceDir,minecraftRoot:config.minecraftRoot,signal:controller.signal,emit:value=>notify('progress',value)});else await versions.prepare({root,versionId:context.selected.id,instanceDir:context.instanceDir,minecraftRoot:config.minecraftRoot,signal:controller.signal,emit:value=>notify('progress',value)});return;}
  await edition.validateInstance(config.instanceDir, payload);
  await edition.migrateProfiles(config.previousInstanceDir, config.instanceDir);
  const localReady = await game.readReady(root, config.instanceDir, config.minecraftRoot);
  const localJava = await core.readJson(path.join(root, 'java.json'), null).catch(() => null);
  const expectedClient = await core.readJson(path.join(payload, 'manifest.json'));
  const localClient = core.clientFile(config.instanceDir);
  const matchesClient = await core.exists(localClient) && core.digest(await fs.readFile(localClient)) === expectedClient.sha256;
  if (localReady && matchesClient && typeof localJava?.executable === 'string' && await core.exists(localJava.executable)) {
    await core.installClient(payload, config.instanceDir);
    notify('progress', { step: 'done', percent: 100, message: 'Zyon Client atualizado com os arquivos locais.' });
    return;
  }
  await core.prepare({ root, payload, ...config, signal: controller.signal,
    emit: value => { if (value.step === 'done') return; notify('progress', { ...value, percent: Math.floor(value.percent * .47) }); } });
  await game.ensureArtifacts({ root, ...config, signal: controller.signal, emit: value => { notify('progress', value); } });
  await log('Instância própria preparada.');
}
register('state', state);
register('skins', () => skinStore.list(root,publisher.skinServiceUrl||''));
register('capes', () => capeStore.list(root));
register('cape-select', async id => { noOperation(true);return capeStore.select(root,id); });
register('skin-add', async () => {
  noOperation(true);
  const result=await dialog.showOpenDialog(window,{title:'Adicionar skin Minecraft (PNG 64×64)',properties:['openFile'],filters:[{name:'Skin Minecraft 64×64 PNG',extensions:['png']}]});
  if(result.canceled||!result.filePaths.length)return skinStore.list(root,publisher.skinServiceUrl||'');
  await skinStore.add(root,result.filePaths[0]);return skinStore.list(root,publisher.skinServiceUrl||'');
});
register('skin-select', async id => { noOperation(true);await skinStore.select(root,id);return skinStore.list(root,publisher.skinServiceUrl||''); });
register('skin-remove', async id => { noOperation(true);await skinStore.remove(root,id);return skinStore.list(root,publisher.skinServiceUrl||''); });
register('versions', options => versions.catalog(root,{refresh:options?.refresh===true}));
register('select-version', async key=>{noOperation(true);busy=true;busyType='version';try{const selected=await versions.select(root,key);await saveConfig({...config,selectedVersion:selected.key});config.selectedVersion=selected.key;gameError='';}finally{busy=false;busyType='';}return state();});
register('window-action', action=>{if(!['minimize','maximize','close'].includes(action))throw Error('Controle de janela inválido.');if(action==='minimize')window.minimize();if(action==='maximize'){if(window.isMaximized())window.unmaximize();else window.maximize();}if(action==='close'){window.close();return{closed:true};}return{maximized:!!window.isMaximized?.()};});
register('pick', async kind => {
  noOperation(true);
  if(versions.context(config,root).selected.kind!=='zyon')throw Error('As pastas das versões Minecraft são organizadas automaticamente.');
  if (kind !== 'instance') throw new Error('Destino inválido.');
  const result = await dialog.showOpenDialog(window, { title: 'Pasta do Zyon Client', properties: ['openDirectory', 'createDirectory'] });
  if (result.canceled) return state();
  const selected = path.resolve(result.filePaths[0]);
  await fs.mkdir(selected, { recursive: true });
  config.instanceDir = selected; config.minecraftRoot = selected;
  await saveConfig(); return state();
});
register('settings', async value => {
  noOperation(false);
  const gb = Number(value?.memoryGB), max = (await state()).maxMemoryGB;
  if (!Number.isInteger(gb) || gb < 1 || gb > max) throw new Error('Quantidade de memória inválida.');
  const patch = value?.theme || {};
  const backgroundChanged = patch.backgroundPath !== undefined && patch.backgroundPath !== config.theme.backgroundPath;
  const animationChanged = patch.animationPath !== undefined && patch.animationPath !== config.theme.animationPath;
  config = { ...config, memoryGB: gb, theme: normalizeTheme({ ...config.theme, ...patch, backgroundRevision: (config.theme?.backgroundRevision || 0) + (backgroundChanged ? 1 : 0), animationRevision: (config.theme?.animationRevision || 0) + (animationChanged ? 1 : 0) }, config.theme) };
  await saveConfig(); return state();
});
register('theme-background', () => chooseThemeAsset('background'));
register('theme-animation-file', () => chooseThemeAsset('animation'));
register('theme-background-clear', async () => { noOperation(false); config.theme = normalizeTheme({ ...config.theme, backgroundPath: '', backgroundRevision: (config.theme.backgroundRevision || 0) + 1 }, config.theme); await saveConfig(); return state(); });
register('theme-animation-clear', async () => { noOperation(false); config.theme = normalizeTheme({ ...config.theme, animation: 'flow', animationPath: '', animationRevision: (config.theme.animationRevision || 0) + 1 }, config.theme); await saveConfig(); return state(); });
register('theme-preview', async () => ({ background: await themeAssetData(config.theme?.backgroundPath, 'image'), animation: await themeAssetData(config.theme?.animationPath, path.extname(config.theme?.animationPath || '').toLowerCase() === '.gif' ? 'image' : 'video') }));
register('prepare', async () => {
  noOperation(true); if (process.platform !== 'win32') throw new Error('Esta distribuição prepara Minecraft para Windows x64.');
  busy = true; busyType = 'prepare'; controller = new AbortController();
  try { await offline.resolveSession(config.offlineNickname); await prepareInstallation(); }
  finally { busy = false; busyType = ''; controller = null; notify('progress', { finished: true }); }
  return state();
});
register('cancel', async () => { controller?.abort(); return true; });
register('nickname', async value => { noOperation(true); const name = offline.nickname(value); await saveConfig({ ...config, offlineNickname: name }); config.offlineNickname = name; return state(); });
register('launch', async () => {
  noOperation(true); if (process.platform !== 'win32') throw new Error('A inicialização desta versão é para Windows x64.');
  busy = true; busyType = 'launch'; controller = new AbortController();
  try {
    let session = await offline.resolveSession(config.offlineNickname);
    if (!(await state()).installed) {
      await prepareInstallation();
      // Large first-time downloads can outlast the session freshness window.
      session = await offline.resolveSession(config.offlineNickname);
    }
    const context=versions.context(config,root);
    if(context.selected.kind==='zyon'){
      await syncClientTheme(context.instanceDir);
      const chosenSkin=await skinStore.apply(root,context.instanceDir,publisher.skinServiceUrl||'');
      const chosenCape=await capeStore.apply(root,context.instanceDir);
      if(chosenCape)await log('Capa selecionada aplicada: '+chosenCape.name+'.');
      try{const result=await skinStore.publish(root,config.offlineNickname,publisher.skinServiceUrl||'');if(result.published)await log('Skin sincronizada para jogadores Zyon.');else if(result.reason==='nick_claimed_on_another_device')await log('A skin deste nick está vinculada a outra instalação.');}
      catch(error){await log('A skin local será usada; falha na sincronização online: '+error.message);}
    }
    const ready=context.selected.kind==='vanilla'||context.selected.kind==='forge'?await versions.readReady(context.stateRoot,context.instanceDir,config.minecraftRoot):await game.readReady(root,config.instanceDir,config.minecraftRoot);
    if (!ready) throw new Error('A instalação está incompleta. Prepare-a novamente.');
    const java=context.selected.kind==='vanilla'||context.selected.kind==='forge'?{executable:ready.javaExecutable}:await core.readJson(path.join(root,'java.json'));
    const gameLog = path.join(root, 'game.log');
    if (await core.exists(gameLog) && (await fs.stat(gameLog)).size > 5 * 1024 * 1024) await fs.rename(gameLog, gameLog + '.previous').catch(() => {});
    if (controller.signal.aborted) throw new Error('Inicialização cancelada.');
    gameReady = false; gameError = '';
    let ended = false;
    const child = await game.launch({ javaExe: java.executable, ready, session, memoryGB: config.memoryGB,
      onOutput: text => { gameLogChain = gameLogChain.then(() => fs.appendFile(gameLog, text)).catch(() => {}); },
      onReady: () => { gameReady = true; notify('game-state', { running: true, ready: true }); },
      onExit: result => { ended = true; gameChild = null; gameReady = false; gameError = result.error || ''; notify('game-state', { running: false, code: result.code, error: gameError }); log('Minecraft encerrado com código ' + result.code + (gameError ? ': ' + gameError : '')); if (window && !window.isDestroyed() && !window.isVisible()) app.quit(); }
    });
    gameChild = !ended && child.exitCode === null ? child : null;
    await log('Processo Java iniciado no modo ' + config.loginMode + '; aguardando o menu do Minecraft.'); notify('game-state', { running: !!gameChild, ready: gameReady });
  } finally { busy = false; busyType = ''; controller = null; notify('progress', { finished: true }); }
  return state();
});
async function checkUpdates(prompt = false) {
  if (!config) return;
  try {
    lastUpdate = await updates.check({ repository: config.githubRepository, currentVersion: app.getVersion() }); updateMessage = lastUpdate.message;
    notify('update-state', lastUpdate);
    if (prompt && lastUpdate.available && !busy && !gameChild && promptedVersion !== lastUpdate.version) {
      promptedVersion = lastUpdate.version;
      const result = await dialog.showMessageBox(window, { type: 'info', title: 'Atualização do Zyon', message: `Zyon ${lastUpdate.version} está disponível.`, detail: (lastUpdate.notes || 'Uma nova versão foi publicada.') + '\n\nSeus mundos e configurações são mantidos.', buttons: ['Ver atualização', 'Mais tarde'], defaultId: 0, cancelId: 1 });
      if (result.response === 0) notify('update-state', { ...lastUpdate, openPage: true });
    }
  } catch (error) { updateMessage = error.message; notify('update-state', { configured: true, available: false, error: error.message }); }
  return { update: lastUpdate, message: updateMessage };
}
register('check-updates', () => checkUpdates(false));
register('install-update', async () => {
  noOperation(true);
  if (!lastUpdate?.available || lastUpdate.repository !== config.githubRepository) throw new Error('Verifique as atualizações antes de instalar.');
  busy = true; busyType = 'update'; controller = new AbortController();
  try {
    let lastReport = 0;
    const file = await updates.download(lastUpdate, { root, signal: controller.signal, report(received, total) {
      if (Date.now() - lastReport < 500 && received !== total) return; lastReport = Date.now();
      notify('update-download', { received, total: total || lastUpdate.size });
    } });
    await core.launchExecutable(file); await log('Instalador de atualização iniciado.'); app.quit();
    return true;
  } finally { busy = false; busyType = ''; controller = null; }
});
register('folder', async kind => {
  if (!['logs', 'instance', 'previous'].includes(kind)) throw new Error('Pasta inválida.');
  if (kind === 'previous' && !config.previousInstanceDir) throw new Error('Não há pasta anterior registrada.');
  const folder = kind === 'logs' ? root : kind === 'previous' ? config.previousInstanceDir : versions.context(config,root).instanceDir; await fs.mkdir(folder, { recursive: true });
  const error = await shell.openPath(folder); if (error) throw new Error(error); return true;
});
register('external', async kind => {
  const urls = { discord: discordUrl, launcher: 'https://www.minecraft.net/download', help: 'https://help.minecraft.net/', azure: 'https://entra.microsoft.com/', github: 'https://github.com/new', review: 'https://aka.ms/mce-reviewappid' };
  if (!urls[kind]) throw new Error('Link inválido.'); await shell.openExternal(urls[kind]); return true;
});
if (lock) app.whenReady().then(async () => {
  await fs.mkdir(root, { recursive: true }); config = defaults();
  if (!await core.exists(path.join(root, 'config.json'))) {
    for (const name of ['ZyonClientPreview', 'ZyonTesteLocal']) {
      const sourceRoot = path.join(app.getPath('appData'), name);
      const old = await core.readJson(path.join(sourceRoot, 'config.json'), null).catch(() => null);
      if (!old) continue;
      if (typeof old.instanceDir === 'string' && path.isAbsolute(old.instanceDir) && await core.exists(old.instanceDir)) config.instanceDir = old.instanceDir;
      if (typeof old.minecraftRoot === 'string' && path.isAbsolute(old.minecraftRoot) && await core.exists(path.join(old.minecraftRoot, 'versions', '1.8.9', '1.8.9.json'))) config.minecraftRoot = old.minecraftRoot;
      try { config.offlineNickname = offline.nickname(old.offlineNickname); } catch {}
      if (Number.isInteger(old.memoryGB) && old.memoryGB >= 1 && old.memoryGB <= 16) config.memoryGB = old.memoryGB;
      const java = await core.readJson(path.join(sourceRoot, 'java.json'), null).catch(() => null);
      if (java && typeof java.executable === 'string' && core.inside(path.join(sourceRoot, 'runtime'), java.executable) && await core.exists(java.executable)) await core.atomicWrite(path.join(root, 'java.json'), JSON.stringify(java));
      await saveConfig(); break;
    }
  }
  try {
    const previous = await core.readJson(path.join(root, 'config.json'), {});
    Object.assign(config, edition.migrate(previous, root, publisher));
    config.loginMode = 'nickname-offline';
    try{config.selectedVersion=versions.profile(previous.selectedVersion||versions.DEFAULT).key;}catch{config.selectedVersion=versions.DEFAULT;}
    try { config.offlineNickname = offline.nickname(previous.offlineNickname); } catch { config.offlineNickname = ''; }
    const sharedMinecraft = path.join(app.getPath('home'), '.minecraft');
    await mergeGameFolder(previous.instanceDir, sharedMinecraft);
    await mergeGameFolder(previous.minecraftRoot, sharedMinecraft);
    config.instanceDir = sharedMinecraft;
    config.minecraftRoot = sharedMinecraft;
    if (Number.isInteger(previous.memoryGB) && previous.memoryGB >= 1 && previous.memoryGB <= 16) config.memoryGB = previous.memoryGB;
    config.theme = normalizeTheme(previous.theme || config.theme, config.theme);
  } catch { await log('Configuração inválida; valores padrão aplicados.'); }
  config.memoryGB = Math.min(config.memoryGB, Math.max(1, Math.min(16, Math.floor(os.totalmem() / 1024 ** 3) - 2)));
  await saveConfig();
  window = new BrowserWindow({ width: 1280, height: 820, minWidth: 980, minHeight: 660, show: false, frame: false, thickFrame: true,
    title: 'Zyon Launcher', backgroundColor: '#060f1b', icon: path.join(__dirname, 'assets/icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true } });
  for(const event of ['maximize','unmaximize','enter-full-screen','leave-full-screen'])window.on(event,()=>notify('window-state',{maximized:window.isMaximized()}));
  window.removeMenu(); window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault()); window.once('ready-to-show', () => window.show());
  window.on('close', event => { if (gameChild) { event.preventDefault(); window.hide(); } });
  await window.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  setTimeout(() => checkUpdates(true), 5000);
  updateTimer = setInterval(() => checkUpdates(true), 30 * 60 * 1000);

}).catch(error => { dialog.showErrorBox('Zyon Launcher', String(error.message)); app.quit(); });
app.on('window-all-closed', () => { if (!gameChild) app.quit(); });
app.on('before-quit', () => { controller?.abort(); if (updateTimer) clearInterval(updateTimer); });

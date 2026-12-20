/* =====================================================================
 * Zyon Games Studios — Main Site Logic
 * ===================================================================== */
(function () {
  'use strict';

  const D = window.ZyonData;
  const esc = D.escapeHtml;

  let activeCategory = 'all';
  let searchQuery = '';
  let toastTimer = null;
  let userSnowPref = null; // null = follow admin config

  // Toast helper
  function showToast(msg, isError) {
    const el = document.getElementById('toast');
    const text = document.getElementById('toastText');
    if (!el || !text) return;
    text.textContent = msg;
    el.classList.toggle('error', Boolean(isError));
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3800);
  }

  // Apply config from localStorage (edited via admin.html)
  function applyConfig() {
    const cfg = D.getConfig();

    document.querySelectorAll('[data-bind="version"]').forEach((el) => {
      el.textContent = cfg.version;
    });
    document.querySelectorAll('[data-bind="fileName"]').forEach((el) => {
      el.textContent = cfg.fileName;
    });
    document.querySelectorAll('[data-bind="fileSize"]').forEach((el) => {
      el.textContent = cfg.fileSize;
    });
    document.querySelectorAll('[data-bind="releaseDate"]').forEach((el) => {
      el.textContent = cfg.releaseDate;
    });
    document.querySelectorAll('[data-bind="siteName"]').forEach((el) => {
      el.textContent = cfg.siteName;
    });

    const headerBrand = document.getElementById('brandNameHeader');
    if (headerBrand) headerBrand.textContent = cfg.siteName;
    const footerBrand = document.getElementById('brandNameFooter');
    if (footerBrand) footerBrand.textContent = cfg.siteName;
    const heroTagline = document.getElementById('heroTagline');
    if (heroTagline) heroTagline.textContent = cfg.tagline;

    const statVer = document.getElementById('statVersion');
    if (statVer) statVer.textContent = cfg.version;

    const stats = D.getStats();
    const statDl = document.getElementById('statDownloads');
    if (statDl) statDl.textContent = stats.totalDownloads.toLocaleString('pt-BR');

    const releaseSummary = document.getElementById('releaseNotesSummary');
    if (releaseSummary) releaseSummary.textContent = cfg.releaseNotesSummary;

    const shaText = document.getElementById('shaExeText');
    if (shaText) shaText.textContent = cfg.sha256Exe;

    // Links
    ['heroDownloadBtn', 'mainDownloadBtn', 'dashDownloadBtn'].forEach((id) => {
      const a = document.getElementById(id);
      if (a) a.href = cfg.downloadUrl;
    });
    const jarLink = document.getElementById('jarDownloadLink');
    if (jarLink) jarLink.href = cfg.jarUrl;
    const sumLink = document.getElementById('checksumsLink');
    if (sumLink) sumLink.href = cfg.checksumsUrl;
    const relLink = document.getElementById('releasePageLink');
    if (relLink) relLink.href = cfg.releasePageUrl;
    const fDiscord = document.getElementById('footerDiscord');
    if (fDiscord) fDiscord.href = cfg.discordInvite;
    const fRepo = document.getElementById('footerRepo');
    if (fRepo) fRepo.href = cfg.repoUrl;

    // Top banner (maintenance vs festive notice)
    const banner = document.getElementById('topBanner');
    const bTag = document.getElementById('bannerVersionTag');
    const bText = document.getElementById('bannerText');
    if (banner && bTag && bText) {
      if (cfg.maintenanceMode) {
        banner.classList.add('maintenance');
        bTag.textContent = 'MANUTENÇÃO:';
        bText.textContent = cfg.maintenanceMessage;
      } else {
        banner.classList.remove('maintenance');
        bTag.textContent = `v${cfg.version}:`;
        bText.textContent = cfg.heroBannerText;
      }
    }

    // Christmas lights garland
    const garland = document.getElementById('festiveGarland');
    if (garland) garland.style.display = cfg.christmasLights ? 'flex' : 'none';

    // Snowfall
    const snowOn = userSnowPref !== null ? userSnowPref : cfg.snowEnabled;
    window.ZyonSnow.setState(snowOn, cfg.snowIntensity);
    const snowBtn = document.getElementById('snowToggleBtn');
    if (snowBtn) snowBtn.setAttribute('aria-pressed', String(snowOn));

    // Registration state notice
    const regNotice = document.getElementById('registerClosedNotice');
    const regBtn = document.querySelector('#clientRegisterForm button[type="submit"]');
    if (regNotice && regBtn) {
      regNotice.classList.toggle('hidden', cfg.registrationOpen);
      regBtn.disabled = !cfg.registrationOpen;
    }
  }

  // Render Announcements
  function renderAnnouncements() {
    const grid = document.getElementById('announcementsGrid');
    if (!grid) return;
    const list = D.getAnnouncements()
      .slice()
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

    if (list.length === 0) {
      grid.innerHTML =
        '<div class="ann-card"><h3>Nenhum aviso publicado</h3><p>Volte em breve para novidades da Zyon Games Studios.</p></div>';
      return;
    }

    const catClass = (c) => {
      const n = String(c || '').toLowerCase();
      if (n.includes('natal')) return 'natal';
      if (n.includes('atualiz')) return 'atualizacao';
      if (n.includes('aviso')) return 'aviso';
      return 'evento';
    };

    grid.innerHTML = list
      .map(
        (item) => `
      <article class="ann-card ${item.pinned ? 'pinned' : ''}">
        <div class="ann-top">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${item.pinned ? '<span class="tag pin">★ Fixado</span>' : ''}
            <span class="tag ${catClass(item.category)}">${esc(item.category)}</span>
          </div>
          <span class="ann-date">${esc(D.formatDatePt(item.date))}</span>
        </div>
        <h3>${esc(item.title)}</h3>
        <p>${esc(item.content)}</p>
      </article>`
      )
      .join('');
  }

  // Render Modules Catalog
  function renderModules() {
    const grid = document.getElementById('modulesGrid');
    const countEl = document.getElementById('modulesCount');
    if (!grid || !countEl) return;

    const user = D.getClientSession();
    const favs = new Set(user?.favorites || []);
    const q = searchQuery.trim().toLowerCase();

    const all = D.getModulesMerged().filter((m) => !m.hidden);
    const filtered = all.filter((m) => {
      const catOk = activeCategory === 'all' || m.category === activeCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.groupLabel.toLowerCase().includes(q) ||
        m.settings.some((s) => s.toLowerCase().includes(q))
      );
    });

    countEl.textContent = `Exibindo ${filtered.length} de ${all.length} módulos e recursos`;

    if (filtered.length === 0) {
      grid.innerHTML =
        '<div class="mod-card" style="grid-column:1/-1;text-align:center;padding:34px"><h3>Nenhum módulo encontrado</h3><p>Tente limpar a busca ou escolher outra categoria.</p></div>';
      return;
    }

    const statusClass = (s) =>
      String(s || 'estável')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '-');

    grid.innerHTML = filtered
      .map((m) => {
        const isFav = favs.has(m.id);
        return `
      <article class="mod-card">
        <div class="mod-head">
          <div>
            <span class="mod-cat">${esc(m.groupLabel)}</span>
            <h3>${esc(m.name)}</h3>
          </div>
          <button class="fav-btn ${isFav ? 'active' : ''}" type="button" data-fav="${esc(m.id)}" title="${isFav ? 'Remover dos favoritos' : 'Favoritar módulo'}" aria-label="${isFav ? 'Remover dos favoritos' : 'Favoritar módulo'}">${isFav ? '★' : '☆'}</button>
        </div>
        <p>${esc(m.description)}</p>
        <div class="mod-tags">
          ${m.settings.map((s) => `<span class="mod-chip">${esc(s)}</span>`).join('')}
        </div>
        ${m.adminNote ? `<div class="mod-admin-note">Admin: ${esc(m.adminNote)}</div>` : ''}
        <div class="mod-footer">
          <span class="status-pill ${statusClass(m.statusLabel)}">${esc(m.statusLabel)}</span>
          <span style="color:var(--dim)">${m.defaultEnabled ? 'Ativo por padrão' : 'Desligado por padrão'}</span>
        </div>
      </article>`;
      })
      .join('');
  }

  // Update navbar / hero client UI based on session
  function updateClientUI() {
    const user = D.getClientSession();
    const label = document.getElementById('clientBtnLabel');
    const avatar = document.getElementById('clientMiniAvatar');
    const previewNick = document.getElementById('previewNick');
    const heroBtn = document.getElementById('heroClientBtn');

    if (user) {
      if (label) label.textContent = user.mcNick || user.username;
      if (avatar) avatar.textContent = (user.mcNick || user.username || 'Z').charAt(0).toUpperCase();
      if (previewNick) previewNick.textContent = user.mcNick || user.username;
      if (heroBtn) heroBtn.querySelector('span').textContent = 'Minha Conta Client';
    } else {
      if (label) label.textContent = 'Área do Client';
      if (avatar) {
        avatar.innerHTML =
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 14.5-4 16 0"/></svg>';
      }
      if (previewNick) previewNick.textContent = 'SeuNick_123';
      if (heroBtn) heroBtn.querySelector('span').textContent = 'Entrar no Client';
    }
  }

  function clearModalAlerts() {
    ['clientAuthError', 'clientAuthSuccess', 'dashMessage'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = '';
        el.classList.add('hidden');
      }
    });
  }

  function setAuthTab(tab) {
    clearModalAlerts();
    const isLogin = tab === 'login';
    document.getElementById('tabLogin').classList.toggle('active', isLogin);
    document.getElementById('tabLogin').setAttribute('aria-selected', String(isLogin));
    document.getElementById('tabRegister').classList.toggle('active', !isLogin);
    document.getElementById('tabRegister').setAttribute('aria-selected', String(!isLogin));
    document.getElementById('clientLoginForm').classList.toggle('hidden', !isLogin);
    document.getElementById('clientRegisterForm').classList.toggle('hidden', isLogin);
  }

  function renderClientDashboard(user) {
    document.getElementById('dashUsername').textContent = user.username;
    document.getElementById('dashRole').textContent = user.role || 'Membro';
    document.getElementById('dashMcNick').value = user.mcNick || user.username;
    document.getElementById('dashVersion').value = user.preferredVersion || 'Zyon Client 1.8.9';
    document.getElementById('dashRam').value = user.ramGb || 4;
    document.getElementById('dashDownloads').value = user.downloads || 0;
    document.getElementById('dashBio').value = user.bio || '';

    const favBox = document.getElementById('dashFavorites');
    const favs = user.favorites || [];
    if (favs.length === 0) {
      favBox.innerHTML =
        '<span style="font-size:12.5px;color:var(--dim)">Nenhum módulo favoritado ainda. Clique na ☆ no catálogo para salvar.</span>';
    } else {
      favBox.innerHTML = favs
        .map((id) => {
          const mod = D.MODULES.find((m) => m.id === id);
          const name = mod ? mod.name : id;
          return `<span class="fav-pill">${esc(name)} <button type="button" data-unfav="${esc(id)}" aria-label="Remover ${esc(name)}">×</button></span>`;
        })
        .join('');
    }
  }

  function openClientModal(defaultTab) {
    clearModalAlerts();
    const modal = document.getElementById('clientModal');
    const card = document.getElementById('clientModalCard');
    const user = D.getClientSession();
    const authView = document.getElementById('clientAuthView');
    const dashView = document.getElementById('clientDashboardView');

    if (user) {
      authView.classList.add('hidden');
      dashView.classList.remove('hidden');
      card.classList.add('wide');
      renderClientDashboard(user);
    } else {
      dashView.classList.add('hidden');
      authView.classList.remove('hidden');
      card.classList.remove('wide');
      setAuthTab(defaultTab || 'login');
    }
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeClientModal() {
    document.getElementById('clientModal').classList.add('hidden');
    document.body.style.overflow = '';
  }

  function toggleFavorite(modId) {
    const user = D.getClientSession();
    if (!user) {
      showToast('Faça login na Área do Client para favoritar módulos.', true);
      openClientModal('login');
      return;
    }
    const users = D.getUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx === -1) return;
    const favs = new Set(users[idx].favorites || []);
    if (favs.has(modId)) {
      favs.delete(modId);
      showToast('Módulo removido dos favoritos.');
    } else {
      favs.add(modId);
      showToast('Módulo salvo nos favoritos do seu perfil!');
    }
    users[idx].favorites = Array.from(favs);
    D.saveUsers(users);
    renderModules();
    if (!document.getElementById('clientDashboardView').classList.contains('hidden')) {
      renderClientDashboard(users[idx]);
    }
  }

  // Optional non-blocking fetch of latest GitHub release to keep version fresh
  async function syncLatestRelease() {
    try {
      const res = await fetch('https://api.github.com/repos/Favelado157/zyon-launcher/releases/latest', {
        headers: { Accept: 'application/vnd.github+json' }
      });
      if (!res.ok) return;
      const rel = await res.json();
      const tag = String(rel.tag_name || '').replace(/^v/, '');
      const cfg = D.getConfig();
      // Only auto-update UI link if repo has a newer version than default and admin didn't customize
      if (tag && tag === cfg.version && Array.isArray(rel.assets)) {
        const exe = rel.assets.find((a) => /\.exe$/i.test(a.name));
        if (exe && exe.browser_download_url) {
          const mb = (exe.size / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
          if (cfg.fileSize !== mb) {
            D.saveConfig({ fileSize: mb });
            applyConfig();
          }
        }
      }
    } catch (_) {
      // Offline or rate-limited: silently rely on stored config
    }
  }

  // Event bindings
  function bindEvents() {
    // Mobile menu
    const menuToggle = document.getElementById('menuToggle');
    const mainNav = document.getElementById('mainNav');
    menuToggle?.addEventListener('click', () => {
      const open = mainNav.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', String(open));
    });
    mainNav?.addEventListener('click', (e) => {
      if (e.target.closest('a')) {
        mainNav.classList.remove('open');
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });

    // Snow toggle button
    document.getElementById('snowToggleBtn')?.addEventListener('click', () => {
      const cfg = D.getConfig();
      const current = userSnowPref !== null ? userSnowPref : cfg.snowEnabled;
      userSnowPref = !current;
      window.ZyonSnow.setState(userSnowPref, cfg.snowIntensity);
      document.getElementById('snowToggleBtn').setAttribute('aria-pressed', String(userSnowPref));
      showToast(userSnowPref ? '❄ Neve natalina ativada.' : 'Neve natalina pausada.');
    });

    // Open client modal
    ['clientAuthBtn', 'heroClientBtn'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', () => openClientModal('login'));
    });
    document.getElementById('footerClientLink')?.addEventListener('click', (e) => {
      e.preventDefault();
      openClientModal('login');
    });

    // Close modal
    document.getElementById('closeClientModal')?.addEventListener('click', closeClientModal);
    document.getElementById('clientModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'clientModal') closeClientModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeClientModal();
        mainNav?.classList.remove('open');
      }
    });

    // Modal tabs
    document.getElementById('tabLogin')?.addEventListener('click', () => setAuthTab('login'));
    document.getElementById('tabRegister')?.addEventListener('click', () => setAuthTab('register'));

    // Client login form
    document.getElementById('clientLoginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearModalAlerts();
      const identifier = document.getElementById('loginIdentifier').value.trim().toLowerCase();
      const password = document.getElementById('loginPassword').value;
      const errEl = document.getElementById('clientAuthError');

      const users = D.getUsers();
      const user = users.find(
        (u) => u.username.toLowerCase() === identifier || u.email.toLowerCase() === identifier
      );
      if (!user) {
        errEl.textContent = 'Conta não encontrada. Confira seu usuário/e-mail ou crie uma conta.';
        errEl.classList.remove('hidden');
        return;
      }
      const hash = await D.sha256(password);
      if (user.passwordHash !== hash) {
        errEl.textContent = 'Senha incorreta. Tente novamente.';
        errEl.classList.remove('hidden');
        return;
      }
      if (user.status === 'banned') {
        errEl.textContent = 'Esta conta foi suspensa pela administração da Zyon Games Studios.';
        errEl.classList.remove('hidden');
        return;
      }

      user.lastLogin = new Date().toISOString();
      D.saveUsers(users);
      D.setClientSession(user.id);
      D.addLog(user.username, 'Login realizado na Área do Client.');
      updateClientUI();
      renderModules();
      openClientModal();
      showToast(`Bem-vindo(a), ${user.mcNick || user.username}!`);
    });

    // Client register form
    document.getElementById('clientRegisterForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearModalAlerts();
      const cfg = D.getConfig();
      const errEl = document.getElementById('clientAuthError');
      if (!cfg.registrationOpen) {
        errEl.textContent = 'Novos cadastros estão pausados no momento.';
        errEl.classList.remove('hidden');
        return;
      }

      const username = document.getElementById('regUsername').value.trim();
      const mcNick = document.getElementById('regMcNick').value.trim();
      const email = document.getElementById('regEmail').value.trim().toLowerCase();
      const password = document.getElementById('regPassword').value;
      const preferredVersion = document.getElementById('regVersion').value;

      if (!D.isValidMcNick(mcNick)) {
        errEl.textContent = 'Nick inválido. Use de 3 a 16 caracteres (letras, números e _).';
        errEl.classList.remove('hidden');
        return;
      }
      const users = D.getUsers();
      if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        errEl.textContent = 'Esse nome de usuário já está em uso.';
        errEl.classList.remove('hidden');
        return;
      }
      if (users.some((u) => u.email.toLowerCase() === email)) {
        errEl.textContent = 'Esse e-mail já está cadastrado.';
        errEl.classList.remove('hidden');
        return;
      }

      const newUser = {
        id: 'usr-' + Date.now(),
        username,
        email,
        passwordHash: await D.sha256(password),
        role: 'Membro',
        status: 'active',
        mcNick,
        preferredVersion,
        ramGb: 4,
        favorites: ['keystrokes', 'effects'],
        bio: '',
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
        downloads: 0
      };
      users.unshift(newUser);
      D.saveUsers(users);
      D.setClientSession(newUser.id);
      D.addLog(username, `Nova conta Client registrada (nick: ${mcNick}).`);
      updateClientUI();
      renderModules();
      openClientModal();
      showToast(`Conta criada! Boas-vindas à Zyon Games Studios, ${mcNick}.`);
    });

    // Save profile in dashboard
    document.getElementById('dashProfileForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const user = D.getClientSession();
      if (!user) return;
      const mcNick = document.getElementById('dashMcNick').value.trim();
      if (!D.isValidMcNick(mcNick)) {
        showToast('Nick inválido. Use 3 a 16 letras, números ou _.', true);
        return;
      }
      const users = D.getUsers();
      const idx = users.findIndex((u) => u.id === user.id);
      if (idx === -1) return;
      users[idx].mcNick = mcNick;
      users[idx].preferredVersion = document.getElementById('dashVersion').value;
      users[idx].ramGb = Math.max(1, Math.min(16, Number(document.getElementById('dashRam').value) || 4));
      users[idx].bio = document.getElementById('dashBio').value.trim();
      D.saveUsers(users);
      D.addLog(user.username, `Perfil atualizado (nick: ${mcNick}).`);
      updateClientUI();
      const msg = document.getElementById('dashMessage');
      msg.textContent = 'Perfil atualizado com sucesso!';
      msg.classList.remove('hidden');
      showToast('Perfil do Client salvo.');
    });

    // Unfav inside dashboard
    document.getElementById('dashFavorites')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-unfav]');
      if (btn) toggleFavorite(btn.dataset.unfav);
    });

    // Logout
    document.getElementById('clientLogoutBtn')?.addEventListener('click', () => {
      const user = D.getClientSession();
      if (user) D.addLog(user.username, 'Logout da Área do Client.');
      D.setClientSession(null);
      updateClientUI();
      renderModules();
      closeClientModal();
      showToast('Você saiu da sua conta.');
    });

    // Module tabs & search
    document.querySelectorAll('.filter-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.cat;
        document.querySelectorAll('.filter-tab').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        renderModules();
      });
    });

    document.getElementById('moduleSearch')?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderModules();
    });

    // Favorite toggle in module cards
    document.getElementById('modulesGrid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-fav]');
      if (btn) toggleFavorite(btn.dataset.fav);
    });

    // Download tracking
    document.addEventListener('click', (e) => {
      const link = e.target.closest('[data-dl]');
      if (!link) return;
      const type = link.dataset.dl;
      const stats = D.bumpDownload(type);
      const statDl = document.getElementById('statDownloads');
      if (statDl) statDl.textContent = stats.totalDownloads.toLocaleString('pt-BR');

      const user = D.getClientSession();
      if (user) {
        const users = D.getUsers();
        const idx = users.findIndex((u) => u.id === user.id);
        if (idx !== -1) {
          users[idx].downloads = (users[idx].downloads || 0) + 1;
          D.saveUsers(users);
          const dd = document.getElementById('dashDownloads');
          if (dd) dd.value = users[idx].downloads;
        }
      }
      D.addLog(user ? user.username : 'Visitante', `Download iniciado (${type === 'jar' ? 'JAR 1.8.9' : 'Instalador EXE'}).`);
      showToast(`Iniciando download do Zyon Launcher ${D.getConfig().version}!`);
    });

    // Copy SHA-256
    document.getElementById('copyShaExe')?.addEventListener('click', async () => {
      const text = document.getElementById('shaExeText').textContent.trim();
      try {
        await navigator.clipboard.writeText(text);
        showToast('SHA-256 copiado para a área de transferência!');
      } catch (_) {
        showToast('Selecione e copie o hash manualmente.', true);
      }
    });

    // Live sync across tabs (admin.html <-> index.html)
    window.addEventListener('storage', (e) => {
      if (!e.key || e.key.startsWith('zgs_')) {
        applyConfig();
        renderAnnouncements();
        renderModules();
        updateClientUI();
      }
    });
  }

  // Init
  async function init() {
    await D.ensureSeedUsers();
    D.bumpVisit();
    const cfg = D.getConfig();
    window.ZyonSnow.init('snowCanvas', {
      enabled: cfg.snowEnabled,
      intensity: cfg.snowIntensity
    });
    applyConfig();
    renderAnnouncements();
    renderModules();
    updateClientUI();
    bindEvents();
    syncLatestRelease();
  }

  init();
})();

/* =====================================================================
 * Zyon Games Studios — Separate Admin Panel Controller
 * Username: admin | Password: admin (verified via SHA-256)
 * ===================================================================== */
(function () {
  'use strict';

  const D = window.ZyonData;
  const esc = D.escapeHtml;
  let toastTimer = null;

  const TAB_META = {
    overview: ['Visão Geral', 'Resumo em tempo real da Zyon Games Studios.'],
    announcements: ['Anúncios & Natal', 'Gerencie o mural de novidades exibido no site público.'],
    release: ['Versão & Download', 'Configure links oficiais, versão, checksum SHA-256 e notas.'],
    users: ['Usuários do Client', 'Administre contas criadas na Área do Client.'],
    modules: ['Módulos & Notas', 'Ajuste selos de status, notas e visibilidade dos módulos.'],
    appearance: ['Tema & Manutenção', 'Controle neve natalina, luzes, títulos e modo manutenção.'],
    logs: ['Logs & Backup', 'Auditoria de ações e exportação/importação em JSON.']
  };

  function showToast(msg, isError) {
    const el = document.getElementById('adminToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle('error', Boolean(isError));
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3500);
  }

  function showApp() {
    document.getElementById('adminGate').classList.add('hidden');
    document.getElementById('adminApp').classList.remove('hidden');
    renderAll();
  }

  function showGate() {
    document.getElementById('adminApp').classList.add('hidden');
    document.getElementById('adminGate').classList.remove('hidden');
  }

  function switchTab(tab) {
    document.querySelectorAll('.sb-link').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.admin-tab').forEach((panel) => {
      panel.classList.toggle('hidden', panel.dataset.panel !== tab);
    });
    const meta = TAB_META[tab] || ['Admin', ''];
    document.getElementById('pageTitle').textContent = meta[0];
    document.getElementById('pageSubtitle').textContent = meta[1];
    document.getElementById('adminSidebar').classList.remove('open');
  }

  function renderHeaderAndKpis() {
    const cfg = D.getConfig();
    const users = D.getUsers();
    const stats = D.getStats();
    const anns = D.getAnnouncements();
    const mods = D.getModulesMerged();

    document.getElementById('headerVersionPill').textContent = 'v' + cfg.version;
    const statusPill = document.getElementById('headerStatusPill');
    if (cfg.maintenanceMode) {
      statusPill.textContent = '● Em Manutenção';
      statusPill.className = 'pill warn';
    } else {
      statusPill.textContent = '● Site Online';
      statusPill.className = 'pill ok';
    }

    const activeUsers = users.filter((u) => u.status !== 'banned').length;
    document.getElementById('kpiUsers').textContent = users.length;
    document.getElementById('kpiUsersSub').textContent = `${activeUsers} ativa(s)`;
    document.getElementById('kpiDownloads').textContent = stats.totalDownloads.toLocaleString('pt-BR');
    document.getElementById('kpiDownloadsSub').textContent = `${stats.exeDownloads} EXE · ${stats.jarDownloads} JAR`;
    document.getElementById('kpiAnnouncements').textContent = anns.length;
    document.getElementById('kpiVisits').textContent = `${stats.siteVisits.toLocaleString('pt-BR')} visitas`;
    document.getElementById('kpiModules').textContent = mods.filter((m) => !m.hidden).length;

    // Quick toggles
    document.getElementById('quickSnow').checked = Boolean(cfg.snowEnabled);
    document.getElementById('quickLights').checked = Boolean(cfg.christmasLights);
    document.getElementById('quickReg').checked = Boolean(cfg.registrationOpen);
    document.getElementById('quickMaint').checked = Boolean(cfg.maintenanceMode);
    window.ZyonSnow.setState(cfg.snowEnabled, 'light');
  }

  function renderLogs() {
    const logs = D.getLogs();
    const renderInto = (el, slice) => {
      if (!el) return;
      if (slice.length === 0) {
        el.innerHTML = '<div style="color:var(--dim);font-size:13px">Nenhum log registrado.</div>';
        return;
      }
      el.innerHTML = slice
        .map(
          (l) => `
        <div class="log-item">
          <span class="log-time">${esc(D.formatDateTimePt(l.at))}</span>
          <span class="log-actor">${esc(l.actor)}</span>
          <span>${esc(l.action)}</span>
        </div>`
        )
        .join('');
    };
    renderInto(document.getElementById('overviewLogs'), logs.slice(0, 8));
    renderInto(document.getElementById('allLogs'), logs);
  }

  function renderAnnouncementsTable() {
    const body = document.getElementById('annTableBody');
    const list = D.getAnnouncements();
    if (list.length === 0) {
      body.innerHTML = '<tr><td colspan="5" style="color:var(--dim)">Nenhum anúncio cadastrado.</td></tr>';
      return;
    }
    body.innerHTML = list
      .map(
        (a) => `
      <tr>
        <td><strong>${esc(a.title)}</strong></td>
        <td><span class="badge-sm">${esc(a.category)}</span></td>
        <td style="font-family:var(--font-mono);font-size:12px">${esc(D.formatDatePt(a.date))}</td>
        <td>${a.pinned ? '<span class="badge-sm ok">Sim</span>' : '—'}</td>
        <td>
          <div class="actions-inline">
            <button class="btn btn-secondary btn-sm" type="button" data-ann-edit="${esc(a.id)}">Editar</button>
            <button class="btn btn-secondary btn-sm" type="button" data-ann-pin="${esc(a.id)}">${a.pinned ? 'Desafixar' : 'Fixar'}</button>
            <button class="btn btn-danger btn-sm" type="button" data-ann-del="${esc(a.id)}">Excluir</button>
          </div>
        </td>
      </tr>`
      )
      .join('');
  }

  function fillConfigForms() {
    const cfg = D.getConfig();
    document.getElementById('cfgVersion').value = cfg.version;
    document.getElementById('cfgReleaseDate').value = cfg.releaseDate;
    document.getElementById('cfgFileName').value = cfg.fileName;
    document.getElementById('cfgFileSize').value = cfg.fileSize;
    document.getElementById('cfgDownloadUrl').value = cfg.downloadUrl;
    document.getElementById('cfgJarUrl').value = cfg.jarUrl;
    document.getElementById('cfgShaExe').value = cfg.sha256Exe;
    document.getElementById('cfgDiscord').value = cfg.discordInvite;
    document.getElementById('cfgReleasePage').value = cfg.releasePageUrl;
    document.getElementById('cfgReleaseNotes').value = cfg.releaseNotesSummary;

    document.getElementById('cfgSiteName').value = cfg.siteName;
    document.getElementById('cfgTagline').value = cfg.tagline;
    document.getElementById('cfgSnowIntensity').value = cfg.snowIntensity || 'medium';
    document.getElementById('cfgBannerText').value = cfg.heroBannerText;
    document.getElementById('cfgMaintMsg').value = cfg.maintenanceMessage;
  }

  function renderUsersTable() {
    const body = document.getElementById('usersTableBody');
    const q = (document.getElementById('userSearch').value || '').trim().toLowerCase();
    const st = document.getElementById('userStatusFilter').value;

    const users = D.getUsers().filter((u) => {
      if (st !== 'all' && u.status !== st) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        (u.mcNick || '').toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });

    if (users.length === 0) {
      body.innerHTML = '<tr><td colspan="7" style="color:var(--dim)">Nenhuma conta encontrada.</td></tr>';
      return;
    }

    body.innerHTML = users
      .map(
        (u) => `
      <tr>
        <td><strong>${esc(u.username)}</strong></td>
        <td style="font-family:var(--font-mono);font-size:12px">${esc(u.mcNick || '—')}</td>
        <td>${esc(u.email)}</td>
        <td><span class="badge-sm">${esc(u.role || 'Membro')}</span></td>
        <td>${u.status === 'banned' ? '<span class="badge-sm danger">Suspenso</span>' : '<span class="badge-sm ok">Ativo</span>'}</td>
        <td>${u.downloads || 0}</td>
        <td>
          <div class="actions-inline">
            <button class="btn btn-secondary btn-sm" type="button" data-usr-role="${esc(u.id)}">Cargo</button>
            <button class="btn btn-secondary btn-sm" type="button" data-usr-ban="${esc(u.id)}">${u.status === 'banned' ? 'Reativar' : 'Suspender'}</button>
            <button class="btn btn-danger btn-sm" type="button" data-usr-del="${esc(u.id)}">Excluir</button>
          </div>
        </td>
      </tr>`
      )
      .join('');
  }

  function renderModulesTable() {
    const body = document.getElementById('modulesTableBody');
    const q = (document.getElementById('adminModSearch').value || '').trim().toLowerCase();
    const mods = D.getModulesMerged().filter(
      (m) => !q || m.name.toLowerCase().includes(q) || m.groupLabel.toLowerCase().includes(q)
    );

    body.innerHTML = mods
      .map(
        (m) => `
      <tr data-mod-row="${esc(m.id)}">
        <td><strong>${esc(m.name)}</strong></td>
        <td style="color:var(--muted);font-size:12px">${esc(m.groupLabel)}</td>
        <td>
          <select data-mod-status="${esc(m.id)}" style="padding:5px 8px;border-radius:7px;background:#050f20;border:1px solid var(--line);font-size:12px">
            ${['Novo', 'Atualizado', 'Em Destaque', 'Estável', 'Desativado']
              .map((opt) => `<option value="${opt}" ${m.statusLabel === opt ? 'selected' : ''}>${opt}</option>`)
              .join('')}
          </select>
        </td>
        <td>
          <input type="text" data-mod-note="${esc(m.id)}" value="${esc(m.adminNote)}" placeholder="Nota opcional…" style="padding:5px 8px;border-radius:7px;background:#050f20;border:1px solid var(--line);font-size:12px;min-width:160px">
        </td>
        <td>
          <input type="checkbox" data-mod-vis="${esc(m.id)}" ${!m.hidden ? 'checked' : ''} aria-label="Exibir ${esc(m.name)}">
        </td>
        <td>
          <button class="btn btn-primary btn-sm" type="button" data-mod-save="${esc(m.id)}">Salvar</button>
        </td>
      </tr>`
      )
      .join('');
  }

  function renderAll() {
    renderHeaderAndKpis();
    renderLogs();
    renderAnnouncementsTable();
    fillConfigForms();
    renderUsersTable();
    renderModulesTable();
  }

  function resetAnnForm() {
    document.getElementById('annEditId').value = '';
    document.getElementById('annFormTitle').textContent = 'Novo Anúncio';
    document.getElementById('annSubmitBtn').textContent = 'Publicar anúncio';
    document.getElementById('annCancelBtn').classList.add('hidden');
    document.getElementById('annForm').reset();
    document.getElementById('annDate').value = new Date().toISOString().slice(0, 10);
  }

  function bindEvents() {
    // Password reveal
    document.getElementById('toggleAdminPass').addEventListener('click', () => {
      const inp = document.getElementById('adminPass');
      const btn = document.getElementById('toggleAdminPass');
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Ocultar' : 'Ver';
    });

    // Admin login
    document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const user = document.getElementById('adminUser').value.trim();
      const pass = document.getElementById('adminPass').value;
      const err = document.getElementById('gateError');
      err.classList.add('hidden');

      const ok = await D.verifyAdminCredentials(user, pass);
      if (!ok) {
        err.textContent = 'Credenciais inválidas. Verifique o username e a senha.';
        err.classList.remove('hidden');
        return;
      }

      D.setAdminSession(true);
      D.addLog('admin', 'Sessão administrativa iniciada.');
      showApp();
      showToast('Bem-vindo ao Painel Admin da Zyon Games Studios!');
    });

    // Admin logout
    document.getElementById('adminLogoutBtn').addEventListener('click', () => {
      D.addLog('admin', 'Sessão administrativa encerrada.');
      D.setAdminSession(false);
      document.getElementById('adminPass').value = '';
      showGate();
    });

    // Navigation
    document.querySelectorAll('.sb-link').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('adminSidebar').classList.toggle('open');
    });

    // Quick toggles
    [
      ['quickSnow', 'snowEnabled', 'Neve natalina'],
      ['quickLights', 'christmasLights', 'Luzes de Natal'],
      ['quickReg', 'registrationOpen', 'Cadastro do Client'],
      ['quickMaint', 'maintenanceMode', 'Modo manutenção']
    ].forEach(([id, key, label]) => {
      document.getElementById(id).addEventListener('change', (e) => {
        D.saveConfig({ [key]: e.target.checked });
        D.addLog('admin', `${label} ${e.target.checked ? 'ativado' : 'desativado'}.`);
        renderHeaderAndKpis();
        renderLogs();
        showToast(`${label} atualizado!`);
      });
    });

    // Announcement form
    document.getElementById('annForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const editId = document.getElementById('annEditId').value;
      const payload = {
        title: document.getElementById('annTitle').value.trim(),
        category: document.getElementById('annCategory').value,
        date: document.getElementById('annDate').value,
        pinned: document.getElementById('annPinned').checked,
        content: document.getElementById('annContent').value.trim()
      };
      const list = D.getAnnouncements();
      if (editId) {
        const idx = list.findIndex((a) => a.id === editId);
        if (idx !== -1) list[idx] = Object.assign({}, list[idx], payload);
        D.addLog('admin', `Anúncio editado: "${payload.title}".`);
        showToast('Anúncio atualizado!');
      } else {
        list.unshift(Object.assign({ id: 'ann-' + Date.now() }, payload));
        D.addLog('admin', `Novo anúncio publicado: "${payload.title}".`);
        showToast('Anúncio publicado no site!');
      }
      D.saveAnnouncements(list);
      resetAnnForm();
      renderAnnouncementsTable();
      renderHeaderAndKpis();
      renderLogs();
    });
    document.getElementById('annCancelBtn').addEventListener('click', resetAnnForm);

    document.getElementById('annTableBody').addEventListener('click', (e) => {
      const editId = e.target.dataset.annEdit;
      const pinId = e.target.dataset.annPin;
      const delId = e.target.dataset.annDel;
      const list = D.getAnnouncements();

      if (editId) {
        const item = list.find((a) => a.id === editId);
        if (!item) return;
        document.getElementById('annEditId').value = item.id;
        document.getElementById('annTitle').value = item.title;
        document.getElementById('annCategory').value = item.category;
        document.getElementById('annDate').value = item.date;
        document.getElementById('annPinned').checked = Boolean(item.pinned);
        document.getElementById('annContent').value = item.content;
        document.getElementById('annFormTitle').textContent = 'Editar Anúncio';
        document.getElementById('annSubmitBtn').textContent = 'Salvar alterações';
        document.getElementById('annCancelBtn').classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (pinId) {
        const item = list.find((a) => a.id === pinId);
        if (!item) return;
        item.pinned = !item.pinned;
        D.saveAnnouncements(list);
        D.addLog('admin', `Anúncio "${item.title}" ${item.pinned ? 'fixado' : 'desafixado'}.`);
        renderAnnouncementsTable();
        renderLogs();
      } else if (delId) {
        const item = list.find((a) => a.id === delId);
        if (!item || !confirm(`Excluir o anúncio "${item.title}"?`)) return;
        D.saveAnnouncements(list.filter((a) => a.id !== delId));
        D.addLog('admin', `Anúncio excluído: "${item.title}".`);
        renderAnnouncementsTable();
        renderHeaderAndKpis();
        renderLogs();
        showToast('Anúncio excluído.');
      }
    });

    // Release config form
    document.getElementById('releaseForm').addEventListener('submit', (e) => {
      e.preventDefault();
      D.saveConfig({
        version: document.getElementById('cfgVersion').value.trim(),
        releaseDate: document.getElementById('cfgReleaseDate').value.trim(),
        fileName: document.getElementById('cfgFileName').value.trim(),
        fileSize: document.getElementById('cfgFileSize').value.trim(),
        downloadUrl: document.getElementById('cfgDownloadUrl').value.trim(),
        jarUrl: document.getElementById('cfgJarUrl').value.trim(),
        sha256Exe: document.getElementById('cfgShaExe').value.trim(),
        discordInvite: document.getElementById('cfgDiscord').value.trim(),
        releasePageUrl: document.getElementById('cfgReleasePage').value.trim(),
        releaseNotesSummary: document.getElementById('cfgReleaseNotes').value.trim()
      });
      D.addLog('admin', `Release atualizada para v${document.getElementById('cfgVersion').value.trim()}.`);
      renderHeaderAndKpis();
      renderLogs();
      showToast('Configurações de release salvas!');
    });

    // Appearance form
    document.getElementById('appearanceForm').addEventListener('submit', (e) => {
      e.preventDefault();
      D.saveConfig({
        siteName: document.getElementById('cfgSiteName').value.trim(),
        tagline: document.getElementById('cfgTagline').value.trim(),
        snowIntensity: document.getElementById('cfgSnowIntensity').value,
        heroBannerText: document.getElementById('cfgBannerText').value.trim(),
        maintenanceMessage: document.getElementById('cfgMaintMsg').value.trim()
      });
      D.addLog('admin', 'Tema natalino e textos institucionais atualizados.');
      renderHeaderAndKpis();
      renderLogs();
      showToast('Aparência atualizada no site!');
    });

    // Add user form
    document.getElementById('adminAddUserForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('newUName').value.trim();
      const mcNick = document.getElementById('newUNick').value.trim();
      const email = document.getElementById('newUEmail').value.trim().toLowerCase();
      const pass = document.getElementById('newUPass').value;
      const role = document.getElementById('newURole').value;

      const users = D.getUsers();
      if (users.some((u) => u.username.toLowerCase() === username.toLowerCase() || u.email.toLowerCase() === email)) {
        showToast('Usuário ou e-mail já existente.', true);
        return;
      }

      users.unshift({
        id: 'usr-' + Date.now(),
        username,
        email,
        passwordHash: await D.sha256(pass),
        role,
        status: 'active',
        mcNick,
        preferredVersion: 'Zyon Client 1.8.9',
        ramGb: 4,
        favorites: [],
        bio: '',
        createdAt: new Date().toISOString(),
        lastLogin: null,
        downloads: 0
      });
      D.saveUsers(users);
      D.addLog('admin', `Usuário "${username}" (${role}) criado manualmente.`);
      e.target.reset();
      document.getElementById('newUPass').value = 'zyon123';
      renderUsersTable();
      renderHeaderAndKpis();
      renderLogs();
      showToast('Conta criada com sucesso!');
    });

    // Users table filters & actions
    document.getElementById('userSearch').addEventListener('input', renderUsersTable);
    document.getElementById('userStatusFilter').addEventListener('change', renderUsersTable);
    document.getElementById('usersTableBody').addEventListener('click', (e) => {
      const roleId = e.target.dataset.usrRole;
      const banId = e.target.dataset.usrBan;
      const delId = e.target.dataset.usrDel;
      const users = D.getUsers();

      if (roleId) {
        const u = users.find((x) => x.id === roleId);
        if (!u) return;
        const cycle = ['Membro', 'VIP Natal', 'Beta Tester', 'Staff'];
        u.role = cycle[(cycle.indexOf(u.role) + 1) % cycle.length];
        D.saveUsers(users);
        D.addLog('admin', `Cargo de "${u.username}" alterado para ${u.role}.`);
        renderUsersTable();
        renderLogs();
        showToast(`Cargo atualizado para ${u.role}.`);
      } else if (banId) {
        const u = users.find((x) => x.id === banId);
        if (!u) return;
        u.status = u.status === 'banned' ? 'active' : 'banned';
        D.saveUsers(users);
        D.addLog('admin', `Usuário "${u.username}" ${u.status === 'banned' ? 'suspenso' : 'reativado'}.`);
        renderUsersTable();
        renderHeaderAndKpis();
        renderLogs();
        showToast(`Conta ${u.status === 'banned' ? 'suspensa' : 'reativada'}.`);
      } else if (delId) {
        const u = users.find((x) => x.id === delId);
        if (!u || !confirm(`Excluir permanentemente a conta "${u.username}"?`)) return;
        D.saveUsers(users.filter((x) => x.id !== delId));
        D.addLog('admin', `Usuário "${u.username}" excluído.`);
        renderUsersTable();
        renderHeaderAndKpis();
        renderLogs();
        showToast('Conta removida.');
      }
    });

    // Modules table search & save
    document.getElementById('adminModSearch').addEventListener('input', renderModulesTable);
    document.getElementById('modulesTableBody').addEventListener('click', (e) => {
      const modId = e.target.dataset.modSave;
      if (!modId) return;
      const statusEl = document.querySelector(`[data-mod-status="${modId}"]`);
      const noteEl = document.querySelector(`[data-mod-note="${modId}"]`);
      const visEl = document.querySelector(`[data-mod-vis="${modId}"]`);
      const meta = D.getModuleMeta();
      meta[modId] = {
        statusLabel: statusEl.value,
        adminNote: noteEl.value.trim(),
        hidden: !visEl.checked
      };
      D.saveModuleMeta(meta);
      D.addLog('admin', `Módulo "${modId}" atualizado (${statusEl.value}).`);
      renderHeaderAndKpis();
      renderLogs();
      showToast(`Módulo ${modId} salvo!`);
    });

    // Export / Import / Reset / Clear logs
    document.getElementById('exportJsonBtn').addEventListener('click', () => {
      const data = JSON.stringify(D.exportAllData(), null, 2);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zyon-games-studios-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      D.addLog('admin', 'Backup JSON exportado.');
      renderLogs();
      showToast('Backup JSON baixado!');
    });

    document.getElementById('importJsonInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          D.importAllData(JSON.parse(String(reader.result)));
          D.addLog('admin', `Backup JSON importado (${file.name}).`);
          renderAll();
          showToast('Backup restaurado com sucesso!');
        } catch (err) {
          showToast('Erro ao importar JSON: ' + err.message, true);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('resetDefaultsBtn').addEventListener('click', async () => {
      if (!confirm('Restaurar todas as configurações, anúncios e contas para o padrão?')) return;
      D.resetAllData();
      await D.ensureSeedUsers();
      D.addLog('admin', 'Dados restaurados para o padrão inicial.');
      renderAll();
      showToast('Padrões restaurados!');
    });

    document.getElementById('clearLogsBtn').addEventListener('click', () => {
      localStorage.removeItem(D.STORAGE_KEYS.logs);
      D.addLog('admin', 'Histórico de logs limpo.');
      renderLogs();
      showToast('Logs limpos.');
    });
  }

  async function init() {
    await D.ensureSeedUsers();
    window.ZyonSnow.init('adminSnowCanvas', { enabled: D.getConfig().snowEnabled, intensity: 'light' });
    document.getElementById('annDate').value = new Date().toISOString().slice(0, 10);
    bindEvents();
    if (D.isAdminAuthenticated()) {
      showApp();
    } else {
      showGate();
    }
  }

  init();
})();

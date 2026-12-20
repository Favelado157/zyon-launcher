/* =====================================================================
 * Zyon Games Studios — Shared Data, Module Catalog & Local Persistence
 * Sincroniza dados entre o site principal (index.html) e o Painel Admin (admin.html)
 * ===================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    config: 'zgs_site_config_v1',
    announcements: 'zgs_announcements_v1',
    users: 'zgs_client_users_v1',
    session: 'zgs_client_session_v1',
    adminSession: 'zgs_admin_session_v1',
    moduleMeta: 'zgs_module_meta_v1',
    stats: 'zgs_stats_v1',
    logs: 'zgs_audit_logs_v1'
  };

  // SHA-256 hex helper (works on HTTPS & localhost via SubtleCrypto with fallback)
  async function sha256(text) {
    const str = String(text ?? '');
    if (global.crypto && global.crypto.subtle) {
      try {
        const enc = new TextEncoder().encode(str);
        const buf = await global.crypto.subtle.digest('SHA-256', enc);
        return Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } catch (_) {
        // Fallback below
      }
    }
    // Lightweight deterministic fallback hash for non-secure file:// contexts
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0, ch; i < str.length; i++) {
      ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (
      'fb_' +
      (h2 >>> 0).toString(16).padStart(8, '0') +
      (h1 >>> 0).toString(16).padStart(8, '0')
    );
  }

  // Admin credential hash for "admin" / "admin"
  const DEFAULT_ADMIN_HASH =
    '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918'; // sha256("admin")
  const DEFAULT_ADMIN_FALLBACK = 'fb_e03c75a6f867293c'; // computed lazily in checkAdminCredentials

  const DEFAULT_CONFIG = {
    siteName: 'Zyon Games Studios',
    tagline: 'Edição Especial de Natal em Azul Neon',
    version: '2.1.28',
    clientJarVersion: '2.0.0',
    releaseDate: '20 de dezembro de 2026',
    fileName: 'Zyon-Launcher-Setup-2.1.28.exe',
    fileSize: '107,1 MB',
    downloadUrl:
      'https://github.com/Favelado157/zyon-launcher/releases/download/v2.1.28/Zyon-Launcher-Setup-2.1.28.exe',
    jarUrl:
      'https://github.com/Favelado157/zyon-launcher/releases/download/v2.1.28/zyon-client-1.8.9-2.0.0.jar',
    checksumsUrl:
      'https://github.com/Favelado157/zyon-launcher/releases/download/v2.1.28/SHA256SUMS.txt',
    releasePageUrl:
      'https://github.com/Favelado157/zyon-launcher/releases/tag/v2.1.28',
    repoUrl: 'https://github.com/Favelado157/zyon-launcher',
    discordInvite: 'https://discord.gg/9bJAcZPVkt',
    sha256Exe: '4120ee076c2767629be8ed273d50042faddff633ad8480a9d826783f70abd0a6',
    sha256Jar: 'e3a01225e823bcbb03c44ebd10b7faac98f45f67927f02623ff554cb435d298d',
    snowEnabled: true,
    snowIntensity: 'medium', // light | medium | heavy
    christmasLights: true,
    registrationOpen: true,
    maintenanceMode: false,
    maintenanceMessage:
      'Estamos preparando uma nova atualização de Natal no Zyon Launcher. Os downloads voltam em instantes!',
    heroBannerText:
      'Atualização de Natal 2.1.28 disponível! Tema natalino em azul neon, widget de Efeitos Ativos e relógio compartilhado KillAura + AutoClicker.',
    releaseNotesSummary:
      'Combinação KillAura + AutoClicker corrigida com relógio compartilhado, novo widget Efeitos Ativos no HUD, tema natalino com neve animada e 112 testes automatizados aprovados (87 Java + 25 Launcher).'
  };

  const DEFAULT_ANNOUNCEMENTS = [
    {
      id: 'ann-natal-2128',
      title: 'Edição Especial de Natal — Zyon Launcher 2.1.28',
      category: 'Natal',
      date: '2026-12-20',
      pinned: true,
      content:
        'Chegou o tema natalino em azul neon com neve animada leve e suporte a movimento reduzido. Atualize agora pelo instalador oficial ou diretamente pelo canal de atualizações dentro do launcher.'
    },
    {
      id: 'ann-efeitos-hud',
      title: 'Novo widget “Efeitos ativos” no HUD Studio',
      category: 'Atualização',
      date: '2026-12-20',
      pinned: false,
      content:
        'Acompanhe regeneração, absorção, resistência ao fogo e outros efeitos de maçãs douradas e poções em tempo real, com nome, nível, ícones e tempo restante. O widget some automaticamente quando não há efeitos.'
    },
    {
      id: 'ann-combate-fix',
      title: 'KillAura + AutoClicker com relógio compartilhado',
      category: 'Atualização',
      date: '2026-12-19',
      pinned: false,
      content:
        'O AutoClicker não é mais bloqueado enquanto o KillAura aguarda o primeiro jogador atingido. Quando ambos miram o mesmo alvo, compartilham o mesmo relógio usando a maior taxa configurada, sem ataques duplicados.'
    },
    {
      id: 'ann-discord',
      title: 'Entre na comunidade oficial no Discord',
      category: 'Evento',
      date: '2026-12-18',
      pinned: false,
      content:
        'Tire dúvidas, compartilhe seus layouts de HUD e acompanhe prévias exclusivas da Zyon Games Studios no nosso servidor oficial do Discord.'
    }
  ];

  // Complete, accurate catalog sourced from Catalog.java & CheatCatalog.java
  const MODULES = [
    // HUD & Interface (10)
    {
      id: 'hud',
      name: 'HUD Zyon',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Exibe a marca Zyon, FPS, coordenadas do jogador (mesmas do F3) e lista de recursos visuais ativos com margens ajustáveis.',
      settings: ['Ícone', 'FPS', 'Coordenadas', 'Lista de módulos', 'Margem X/Y'],
      defaultStatus: 'Estável'
    },
    {
      id: 'keystrokes',
      name: 'Keystrokes',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Mostra teclas pressionadas, botões do mouse, pulo e CPS reais. Editor de layout permite mover, adicionar, remover e trocar até 8 teclas.',
      settings: ['Mouse e CPS', 'Pulo', 'Paleta / HEX', 'Opacidade e contorno', 'Editor de 8 teclas'],
      defaultStatus: 'Em Destaque'
    },
    {
      id: 'fps',
      name: 'FPS',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Exibe a taxa real de quadros por segundo com cores separadas para legenda, colchetes e valor, além de formatos e altura de linha.',
      settings: ['Cores separadas', '4 formatos', 'Altura da linha', 'Escala e posição'],
      defaultStatus: 'Estável'
    },
    {
      id: 'effects',
      name: 'Efeitos ativos',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Lista efeitos de maçãs douradas e poções informados pelo jogo/servidor com ícone, nome, nível e tempo restante. Some quando vazio.',
      settings: ['Ícones', 'Nível', 'Tempo restante', 'Cor do texto', 'Opacidade do fundo'],
      defaultStatus: 'Novo'
    },
    {
      id: 'health',
      name: 'Vida',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Mostra a vida acima da cabeça dos jogadores (valor, percentual ou absorção). Respeita 32 blocos, F1, invisibilidade, agachamento e equipes.',
      settings: ['Valor / % / Absorção', 'Ícone coração', 'Modo hardcore', 'Escala'],
      defaultStatus: 'Estável'
    },
    {
      id: 'mainhand',
      name: 'Mão principal',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Mostra o item atualmente equipado na mão principal com durabilidade real em barra, percentual ou valor restante.',
      settings: ['Barra / % / Restante', 'Cor simples ou gradiente', 'Posição e escala'],
      defaultStatus: 'Estável'
    },
    {
      id: 'helmet',
      name: 'Capacete',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Widget independente do capacete equipado com durabilidade real em tempo real. Suporta texturas CIT de armadura.',
      settings: ['Barra / % / Restante', 'Gradiente verde→vermelho', 'Posição livre'],
      defaultStatus: 'Estável'
    },
    {
      id: 'chestplate',
      name: 'Peitoral',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Widget independente do peitoral equipado com leitura real de durabilidade e prévia no editor de HUD.',
      settings: ['Barra / % / Restante', 'Gradiente de durabilidade', 'Posição livre'],
      defaultStatus: 'Estável'
    },
    {
      id: 'leggings',
      name: 'Calça',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Widget independente para acompanhar a durabilidade da calça equipada durante o PvP sem abrir o inventário.',
      settings: ['Barra / % / Restante', 'Gradiente de durabilidade', 'Posição livre'],
      defaultStatus: 'Estável'
    },
    {
      id: 'boots',
      name: 'Botas',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Widget independente das botas equipadas com indicador visual de desgaste e suporte a alinhamento automático.',
      settings: ['Barra / % / Restante', 'Gradiente de durabilidade', 'Posição livre'],
      defaultStatus: 'Estável'
    },
    {
      id: 'autotext',
      name: 'Autotexto',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: true,
      description:
        'Botão AT no canto inferior direito do chat com até 6 mensagens ou comandos editáveis. Envio único por tecla configurada, sem spam periódico.',
      settings: ['6 slots editáveis', 'Atalhos livres', 'Até 100 caracteres', 'Salvo localmente'],
      defaultStatus: 'Estável'
    },
    {
      id: 'theme',
      name: 'Aparência & Temas',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Temas Zyon, Glass e Vanilla com 6 paletas, cor HEX personalizada, desfoque opcional em mundos carregados, sons e perfis salvos.',
      settings: ['Zyon / Glass / Vanilla', 'Azul neon padrão', 'Blur de menu', 'Perfis JSON'],
      defaultStatus: 'Em Destaque'
    },
    {
      id: 'badge',
      name: 'Insígnia Zyon',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Exibe o emblema Zyon antes do seu nome no TAB e no F5, preservando cargos, cores e prefixos do servidor.',
      settings: ['Visível neste client', 'Preserva prefixos'],
      defaultStatus: 'Estável'
    },
    {
      id: 'selfname',
      name: 'Meu nick no F5',
      category: 'hud',
      groupLabel: 'HUD & Interface',
      defaultEnabled: false,
      description:
        'Mostra seu próprio nick acima da cabeça nas duas câmeras em terceira pessoa (F5), ocultando ao agachar, dormir ou usar F1.',
      settings: ['Tamanho do nick (0.7×–1.5×)', 'Respeita profundidade'],
      defaultStatus: 'Estável'
    },

    // Visual & Render (8)
    {
      id: 'optifinecape',
      name: 'Capa OptiFine',
      category: 'visual',
      groupLabel: 'Visual & Render',
      defaultEnabled: true,
      description:
        'Consulta a capa pública associada ao nick em s.optifine.net em segundo plano com cache local e rota HTTP de compatibilidade. Não requer OptiFine.',
      settings: ['Carregamento assíncrono', 'Cache local', 'Capas de outros jogadores'],
      defaultStatus: 'Em Destaque'
    },
    {
      id: 'armorcit',
      name: 'Armadura CIT',
      category: 'visual',
      groupLabel: 'Visual & Render',
      defaultEnabled: true,
      description:
        'Suporte nativo a regras type=armor e type=item em mcpatcher/cit ou optifine/cit para trocar texturas de armadura por durabilidade, dano ou weight.',
      settings: ['damageMask', 'stackSize', 'Prioridade e weight', 'Recarrega com F3+T'],
      defaultStatus: 'Em Destaque'
    },
    {
      id: 'fullbright',
      name: 'Fullbright',
      category: 'visual',
      groupLabel: 'Visual & Render',
      defaultEnabled: false,
      description:
        'Aumenta a iluminação local do ambiente para cavernas e noites escuras. Restaura automaticamente o brilho original ao desligar ou sair do mundo.',
      settings: ['Atalho configurável', 'Restauração automática'],
      defaultStatus: 'Estável'
    },
    {
      id: 'itemphysics',
      name: 'Item Physics',
      category: 'visual',
      groupLabel: 'Visual & Render',
      defaultEnabled: false,
      description:
        'Inclina e gira visualmente os itens caídos no chão com velocidade ajustável. Não altera colisões nem física do servidor.',
      settings: ['Velocidade de rotação (0–10)'],
      defaultStatus: 'Estável'
    },
    {
      id: 'nametag',
      name: 'Nametag',
      category: 'visual',
      groupLabel: 'Visual & Render',
      defaultEnabled: false,
      description:
        'Permite ocultar etiquetas acima dos jogadores ou controlar a exibição do próprio nome em conjunto com Meu nick no F5.',
      settings: ['Ocultar todas', 'Mostrar próprio nome'],
      defaultStatus: 'Estável'
    },
    {
      id: 'classicpvp',
      name: 'PvP Clássico (1.7)',
      category: 'visual',
      groupLabel: 'Visual & Render',
      defaultEnabled: false,
      description:
        'Animações visuais inspiradas na 1.7 para bloqueio com espada, comida, vara de pescar, posição dos itens e inventário centralizado com efeitos.',
      settings: ['Inventário centralizado', 'Espada/bloqueio', 'Comida e vara', 'Animação de equipar'],
      defaultStatus: 'Estável'
    },
    {
      id: 'blockoverlay',
      name: 'Contorno de blocos',
      category: 'visual',
      groupLabel: 'Visual & Render',
      defaultEnabled: false,
      description:
        'Personaliza cor, espessura e preenchimento translúcido do bloco selecionado pela mira, respeitando profundidade normal.',
      settings: ['Cor do contorno', 'Espessura (1–5)', 'Preenchimento e opacidade'],
      defaultStatus: 'Estável'
    },
    {
      id: 'crosshair',
      name: 'Mira (Crosshair)',
      category: 'visual',
      groupLabel: 'Visual & Render',
      defaultEnabled: false,
      description:
        'Personaliza a mira em primeira pessoa ajustando tamanho, espaço central e ponto no meio. Efeito exclusivamente visual.',
      settings: ['Tamanho (2–16)', 'Espaço central (1–12)', 'Ponto central'],
      defaultStatus: 'Estável'
    },
    {
      id: 'zoom',
      name: 'Zoom',
      category: 'visual',
      groupLabel: 'Visual & Render',
      defaultEnabled: false,
      description:
        'Aproxima a câmera enquanto você segura a tecla C (personalizável em Controles) com fator de ampliação ajustável sem depender do OptiFine.',
      settings: ['Tecla C padrão', 'Ampliação (1.5×–6×)'],
      defaultStatus: 'Estável'
    },

    // Xit • Combate (4)
    {
      id: 'killaura',
      name: 'KillAura',
      category: 'combat',
      groupLabel: 'Xit • Combate',
      defaultEnabled: false,
      description:
        'Modo “Primeiro jogador atingido” fixa o foco no primeiro jogador atacado com anel visual no alvo. Modo “Automático” mantém filtros, alcance, FOV e prioridade.',
      settings: ['Foco travado / Automático', 'Alcance 1–6', 'CPS 1–20', 'FOV', 'Anel no alvo', 'Exigir arma'],
      defaultStatus: 'Atualizado'
    },
    {
      id: 'triggerbot',
      name: 'TriggerBot',
      category: 'combat',
      groupLabel: 'Xit • Combate',
      defaultEnabled: false,
      description:
        'Ataca automaticamente a entidade que estiver exatamente sob a mira, respeitando os filtros de alvo do KillAura e exigência de arma.',
      settings: ['CPS 1–20', 'Alcance 1–6', 'Exigir arma'],
      defaultStatus: 'Estável'
    },
    {
      id: 'autoclicker',
      name: 'AutoClicker',
      category: 'combat',
      groupLabel: 'Xit • Combate',
      defaultEnabled: false,
      description:
        'Repete ataques ao segurar o botão esquerdo em jogadores e todos os mobs (incluindo golems), sem atrapalhar a mineração. Compartilha relógio com o KillAura.',
      settings: ['CPS 1–20', 'Exigir arma', 'Relógio compartilhado'],
      defaultStatus: 'Atualizado'
    },
    {
      id: 'aimassist',
      name: 'AimAssist',
      category: 'combat',
      groupLabel: 'Xit • Combate',
      defaultEnabled: false,
      description:
        'Suaviza e ajusta a mira enquanto o botão esquerdo está pressionado dentro do alcance e campo de visão configurados.',
      settings: ['Alcance 1–6', 'FOV 5–180°', 'Graus/tick', 'Exigir arma'],
      defaultStatus: 'Estável'
    },

    // Xit • Movimento (6)
    {
      id: 'autosprint',
      name: 'AutoSprint',
      category: 'movement',
      groupLabel: 'Xit • Movimento',
      defaultEnabled: false,
      description:
        'Mantém a corrida ativada automaticamente ao caminhar, com opção de corrida em todas as direções.',
      settings: ['Omni-direcional opcional'],
      defaultStatus: 'Estável'
    },
    {
      id: 'fly',
      name: 'Fly',
      category: 'movement',
      groupLabel: 'Xit • Movimento',
      defaultEnabled: false,
      description:
        'Permite voo controlado (Espaço sobe, Agachar desce) com velocidades horizontal e vertical independentes.',
      settings: ['Velocidade horizontal', 'Velocidade vertical'],
      defaultStatus: 'Estável'
    },
    {
      id: 'speed',
      name: 'Speed',
      category: 'movement',
      groupLabel: 'Xit • Movimento',
      defaultEnabled: false,
      description:
        'Ajusta a velocidade horizontal em blocos por tick com modo opcional de Bunny Hop.',
      settings: ['Blocos / tick', 'Bunny hop'],
      defaultStatus: 'Estável'
    },
    {
      id: 'step',
      name: 'Step',
      category: 'movement',
      groupLabel: 'Xit • Movimento',
      defaultEnabled: false,
      description:
        'Aumenta a altura máxima de subida automática em blocos e restaura o valor original ao desligar.',
      settings: ['Altura (0.6–2.5 blocos)'],
      defaultStatus: 'Estável'
    },
    {
      id: 'autojump',
      name: 'AutoJump',
      category: 'movement',
      groupLabel: 'Xit • Movimento',
      defaultEnabled: false,
      description: 'Executa pulos automáticos ao se deslocar pelo chão.',
      settings: ['Atalho configurável'],
      defaultStatus: 'Estável'
    },
    {
      id: 'safewalk',
      name: 'SafeWalk',
      category: 'movement',
      groupLabel: 'Xit • Movimento',
      defaultEnabled: false,
      description:
        'Agacha automaticamente próximo a bordas sem bloco de apoio para evitar quedas acidentais ao construir pontes.',
      settings: ['Distância da borda (0.1–0.8)'],
      defaultStatus: 'Estável'
    },

    // Xit • Utilidades (5)
    {
      id: 'esp',
      name: 'ESP',
      category: 'utility',
      groupLabel: 'Xit • Utilidades',
      defaultEnabled: false,
      description:
        'Desenha caixas ao redor das entidades carregadas no mundo com filtros de jogadores, monstros, animais e distância máxima.',
      settings: ['Jogadores/Mobs/Animais', 'Através de paredes', 'Distância até 160', 'Espessura'],
      defaultStatus: 'Estável'
    },
    {
      id: 'tracers',
      name: 'Tracers',
      category: 'utility',
      groupLabel: 'Xit • Utilidades',
      defaultEnabled: false,
      description:
        'Traça linhas da câmera até entidades carregadas conforme filtros de alvo e alcance configurados.',
      settings: ['Jogadores/Mobs/Animais', 'Através de paredes', 'Distância até 160'],
      defaultStatus: 'Estável'
    },
    {
      id: 'autotool',
      name: 'AutoTool',
      category: 'utility',
      groupLabel: 'Xit • Utilidades',
      defaultEnabled: false,
      description:
        'Seleciona automaticamente a ferramenta mais rápida da hotbar ao quebrar blocos, podendo restaurar o slot anterior ao soltar.',
      settings: ['Restaurar slot ao soltar'],
      defaultStatus: 'Estável'
    },
    {
      id: 'autoeat',
      name: 'AutoEat',
      category: 'utility',
      groupLabel: 'Xit • Utilidades',
      defaultEnabled: false,
      description:
        'Consome automaticamente alimentos disponíveis na hotbar quando a fome cair abaixo do limite escolhido.',
      settings: ['Limite de fome (1–19)'],
      defaultStatus: 'Estável'
    },
    {
      id: 'fastplace',
      name: 'FastPlace',
      category: 'utility',
      groupLabel: 'Xit • Utilidades',
      defaultEnabled: false,
      description:
        'Reduz o intervalo local entre a colocação de blocos consecutivos de 4 até 0 ticks.',
      settings: ['Intervalo (0–4 ticks)'],
      defaultStatus: 'Estável'
    }
  ];

  // Seed demo client account (password hashed lazily via ensureSeeded)
  const SEED_USERS_RAW = [
    {
      id: 'usr-zyon-demo',
      username: 'PlayerZyon',
      email: 'player@zyongames.com',
      passwordPlain: 'zyon2026',
      role: 'VIP Natal',
      status: 'active',
      mcNick: 'Zyon_Natal',
      preferredVersion: 'Zyon Client 1.8.9',
      ramGb: 4,
      favorites: ['keystrokes', 'effects', 'optifinecape', 'armorcit'],
      bio: 'Explorando a edição especial de Natal do Zyon Client!',
      createdAt: '2026-12-20T12:00:00Z',
      lastLogin: null,
      downloads: 1
    }
  ];

  const DEFAULT_STATS = {
    totalDownloads: 128,
    siteVisits: 642,
    exeDownloads: 109,
    jarDownloads: 19
  };

  function readJson(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return structuredCloneFallback(fallback);
      return JSON.parse(raw);
    } catch (_) {
      return structuredCloneFallback(fallback);
    }
  }

  function writeJson(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function structuredCloneFallback(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function getConfig() {
    const saved = readJson(STORAGE_KEYS.config, {});
    return Object.assign({}, DEFAULT_CONFIG, saved);
  }

  function saveConfig(partial) {
    const next = Object.assign({}, getConfig(), partial);
    writeJson(STORAGE_KEYS.config, next);
    return next;
  }

  function getAnnouncements() {
    const saved = readJson(STORAGE_KEYS.announcements, null);
    if (!Array.isArray(saved)) {
      writeJson(STORAGE_KEYS.announcements, DEFAULT_ANNOUNCEMENTS);
      return structuredCloneFallback(DEFAULT_ANNOUNCEMENTS);
    }
    return saved;
  }

  function saveAnnouncements(list) {
    writeJson(STORAGE_KEYS.announcements, list);
    return list;
  }

  function getModuleMeta() {
    return readJson(STORAGE_KEYS.moduleMeta, {});
  }

  function saveModuleMeta(meta) {
    writeJson(STORAGE_KEYS.moduleMeta, meta);
    return meta;
  }

  function getModulesMerged() {
    const meta = getModuleMeta();
    return MODULES.map((m) => {
      const ov = meta[m.id] || {};
      return Object.assign({}, m, {
        statusLabel: ov.statusLabel !== undefined ? ov.statusLabel : m.defaultStatus,
        adminNote: ov.adminNote || '',
        hidden: Boolean(ov.hidden)
      });
    });
  }

  function getStats() {
    const saved = readJson(STORAGE_KEYS.stats, {});
    return Object.assign({}, DEFAULT_STATS, saved);
  }

  function bumpDownload(type) {
    const s = getStats();
    s.totalDownloads += 1;
    if (type === 'jar') s.jarDownloads += 1;
    else s.exeDownloads += 1;
    writeJson(STORAGE_KEYS.stats, s);
    return s;
  }

  function bumpVisit() {
    const s = getStats();
    s.siteVisits += 1;
    writeJson(STORAGE_KEYS.stats, s);
    return s;
  }

  function getLogs() {
    const logs = readJson(STORAGE_KEYS.logs, null);
    if (!Array.isArray(logs)) {
      const initial = [
        {
          id: 'log-init',
          at: new Date().toISOString(),
          actor: 'Sistema',
          action: 'Site Zyon Games Studios v2.1.28 inicializado com tema de Natal azul neon.'
        }
      ];
      writeJson(STORAGE_KEYS.logs, initial);
      return initial;
    }
    return logs;
  }

  function addLog(actor, action) {
    const logs = getLogs();
    logs.unshift({
      id: 'log-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      at: new Date().toISOString(),
      actor: String(actor || 'Sistema'),
      action: String(action || '')
    });
    writeJson(STORAGE_KEYS.logs, logs.slice(0, 120));
    return logs;
  }

  async function ensureSeedUsers() {
    let users = readJson(STORAGE_KEYS.users, null);
    if (!Array.isArray(users) || users.length === 0) {
      users = [];
      for (const raw of SEED_USERS_RAW) {
        const hash = await sha256(raw.passwordPlain);
        const u = Object.assign({}, raw, { passwordHash: hash });
        delete u.passwordPlain;
        users.push(u);
      }
      writeJson(STORAGE_KEYS.users, users);
    }
    return users;
  }

  function getUsers() {
    const users = readJson(STORAGE_KEYS.users, []);
    return Array.isArray(users) ? users : [];
  }

  function saveUsers(users) {
    writeJson(STORAGE_KEYS.users, users);
    return users;
  }

  function getClientSession() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEYS.session);
      if (!raw) return null;
      const sess = JSON.parse(raw);
      const user = getUsers().find((u) => u.id === sess.userId);
      if (!user || user.status === 'banned') {
        global.localStorage.removeItem(STORAGE_KEYS.session);
        return null;
      }
      return user;
    } catch (_) {
      return null;
    }
  }

  function setClientSession(userId) {
    if (!userId) {
      global.localStorage.removeItem(STORAGE_KEYS.session);
      return;
    }
    writeJson(STORAGE_KEYS.session, { userId, at: new Date().toISOString() });
  }

  async function verifyAdminCredentials(username, password) {
    const u = String(username || '').trim();
    const pHash = await sha256(String(password || ''));
    const expectedAdminHash = await sha256('admin');
    return u === 'admin' && (pHash === DEFAULT_ADMIN_HASH || pHash === expectedAdminHash);
  }

  function isAdminAuthenticated() {
    try {
      const raw = global.sessionStorage.getItem(STORAGE_KEYS.adminSession);
      if (!raw) return false;
      const data = JSON.parse(raw);
      return Boolean(data && data.authenticated && data.username === 'admin');
    } catch (_) {
      return false;
    }
  }

  function setAdminSession(authenticated) {
    try {
      if (authenticated) {
        global.sessionStorage.setItem(
          STORAGE_KEYS.adminSession,
          JSON.stringify({ authenticated: true, username: 'admin', at: new Date().toISOString() })
        );
      } else {
        global.sessionStorage.removeItem(STORAGE_KEYS.adminSession);
      }
    } catch (_) {
      // ignore
    }
  }

  function exportAllData() {
    return {
      exportedAt: new Date().toISOString(),
      source: 'Zyon Games Studios Admin Backup',
      config: getConfig(),
      announcements: getAnnouncements(),
      users: getUsers(),
      moduleMeta: getModuleMeta(),
      stats: getStats(),
      logs: getLogs()
    };
  }

  function importAllData(payload) {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Arquivo JSON inválido.');
    }
    if (payload.config && typeof payload.config === 'object') {
      writeJson(STORAGE_KEYS.config, Object.assign({}, DEFAULT_CONFIG, payload.config));
    }
    if (Array.isArray(payload.announcements)) {
      writeJson(STORAGE_KEYS.announcements, payload.announcements);
    }
    if (Array.isArray(payload.users)) {
      writeJson(STORAGE_KEYS.users, payload.users);
    }
    if (payload.moduleMeta && typeof payload.moduleMeta === 'object') {
      writeJson(STORAGE_KEYS.moduleMeta, payload.moduleMeta);
    }
    if (payload.stats && typeof payload.stats === 'object') {
      writeJson(STORAGE_KEYS.stats, Object.assign({}, DEFAULT_STATS, payload.stats));
    }
    if (Array.isArray(payload.logs)) {
      writeJson(STORAGE_KEYS.logs, payload.logs);
    }
  }

  function resetAllData() {
    Object.values(STORAGE_KEYS).forEach((key) => {
      if (key !== STORAGE_KEYS.adminSession) {
        global.localStorage.removeItem(key);
      }
    });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDatePt(iso) {
    if (!iso) return '—';
    const parts = String(iso).slice(0, 10).split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    try {
      return new Date(iso).toLocaleDateString('pt-BR');
    } catch (_) {
      return String(iso);
    }
  }

  function formatDateTimePt(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (_) {
      return String(iso);
    }
  }

  function isValidMcNick(nick) {
    return /^[A-Za-z0-9_]{3,16}$/.test(String(nick || '').trim());
  }

  global.ZyonData = {
    STORAGE_KEYS,
    DEFAULT_CONFIG,
    DEFAULT_ANNOUNCEMENTS,
    MODULES,
    sha256,
    getConfig,
    saveConfig,
    getAnnouncements,
    saveAnnouncements,
    getModuleMeta,
    saveModuleMeta,
    getModulesMerged,
    getStats,
    bumpDownload,
    bumpVisit,
    getLogs,
    addLog,
    ensureSeedUsers,
    getUsers,
    saveUsers,
    getClientSession,
    setClientSession,
    verifyAdminCredentials,
    isAdminAuthenticated,
    setAdminSession,
    exportAllData,
    importAllData,
    resetAllData,
    escapeHtml,
    formatDatePt,
    formatDateTimePt,
    isValidMcNick
  };
})(window);

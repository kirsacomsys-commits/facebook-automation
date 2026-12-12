import './style.css';
import * as THREE from 'three';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { auth, db, firebaseConfigured, firebaseStatus } from './firebase';
import { isCampusRecord, isPartnerRecord, type CampusRecord, type PartnerRecord } from './domain/institution';

type SectionId = 'overview' | 'admissions' | 'campuses' | 'partners' | 'departments' | 'students' | 'staff' | 'attendance' | 'finance' | 'analytics' | 'security';
type NavItem = { id: SectionId; label: string; icon: string; group: string; description: string };

const navItems: NavItem[] = [
  { id: 'overview', label: 'Institution Overview', icon: '⌂', group: 'COMMAND', description: 'A unified operational picture across the institution.' },
  { id: 'admissions', label: 'Admissions', icon: '⇥', group: 'INSTITUTION', description: 'Applications, applicant journeys and admission decisions.' },
  { id: 'campuses', label: 'Campus Management', icon: '⌖', group: 'INSTITUTION', description: 'Independent campus records, domains, tracks and operations.' },
  { id: 'partners', label: 'Partner Network', icon: '⌘', group: 'INSTITUTION', description: 'Strategic partners, education partners and vendors.' },
  { id: 'departments', label: 'Departments', icon: '▦', group: 'INSTITUTION', description: 'Department ownership, responsibilities and reporting.' },
  { id: 'students', label: 'Students', icon: '◎', group: 'PEOPLE', description: 'Student records and lifecycle management.' },
  { id: 'staff', label: 'Staff & HR', icon: '♙', group: 'PEOPLE', description: 'Staff directory, roles and workforce operations.' },
  { id: 'attendance', label: 'Attendance', icon: '◷', group: 'OPERATIONS', description: 'Attendance operations and exception monitoring.' },
  { id: 'finance', label: 'Finance', icon: '◈', group: 'OPERATIONS', description: 'Institutional income, expenses and payment oversight.' },
  { id: 'analytics', label: 'Analytics', icon: '⌁', group: 'INTELLIGENCE', description: 'Cross-institution reporting and performance insights.' },
  { id: 'security', label: 'Security & Access', icon: '⛨', group: 'GOVERNANCE', description: 'Identity, permissions, audit trails and security posture.' }
];

const app = document.querySelector<HTMLDivElement>('#app')!;
let activeSection: SectionId = 'overview';
let unsubscribeAuth: (() => void) | null = null;
let scene: THREE.Scene | null = null;
let renderer: THREE.WebGLRenderer | null = null;
let animationFrame = 0;
let currentOrgId = '';
let currentRole = '';
let currentCampusIds: string[] = [];
let campusRecords: CampusRecord[] = [];
let partnerRecords: PartnerRecord[] = [];
let structureRequest = 0;

function icon(name: string): string {
  const paths: Record<string, string> = {
    overview: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    admissions: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    campuses: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4"/>',
    partners: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3 2.5-5 6-5s6 2 6 5m0-4c3.5-.5 6 1 6 4"/>',
    departments: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
    students: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3-7 8-7s8 3 8 7"/>',
    staff: '<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2M19 8h3m-1.5-1.5v3"/>',
    attendance: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    finance: '<path d="M3 7h18v13H3zM3 7l3-4h12l3 4M16 14h5"/>',
    analytics: '<path d="M3 3v18h18M7 14l4-4 3 3 6-7"/>',
    security: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/>'
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths[name] ?? paths.overview}</svg>`;
}

function renderShell(): void {
  const groups = [...new Set(navItems.map((item) => item.group))];
  app.innerHTML = `
    <div class="hud-frame">
      <div class="hud-corner tl"></div><div class="hud-corner tr"></div><div class="hud-corner bl"></div><div class="hud-corner br"></div>
      <aside class="sidebar" id="sidebar">
        <div class="brand"><div class="brand-mark">✳</div><div><strong>AIPECT</strong><small>INSTITUTIONAL SYSTEMS</small></div></div>
        <div class="side-status"><span class="pulse"></span><span>COMMAND NETWORK</span><b>ONLINE</b></div>
        <nav class="nav-list" aria-label="Main navigation">
          ${groups.map((group) => `<div class="nav-group"><div class="nav-caption">${group}</div>${navItems.filter((item) => item.group === group).map((item) => `<button class="nav-item ${item.id === activeSection ? 'active' : ''}" data-section="${item.id}"><span class="nav-icon">${icon(item.id)}</span><span>${item.label}</span><i></i></button>`).join('')}</div>`).join('')}
        </nav>
        <div class="sidebar-foot"><div class="secure-mark">◇ SECURE WORKSPACE</div><small>AIPECT INTERNATIONAL<br/>Institutional Command Center</small></div>
      </aside>
      <main class="main-area">
        <header class="topbar">
          <button class="menu-toggle" id="menuToggle" aria-label="Toggle navigation">☰</button>
          <div class="breadcrumbs"><span>AIPECT</span><i>/</i><b id="crumb">Institution Overview</b></div>
          <div class="top-actions"><div class="connection"><span class="pulse"></span><span id="connectionLabel">CONNECTING</span></div><div class="user-chip"><div class="avatar" id="avatar">A</div><div><b id="userLabel">Secure session</b><small id="roleLabel">Awaiting identity</small></div></div><button class="icon-button" id="logoutButton" title="Sign out" aria-label="Sign out">⇥</button></div>
        </header>
        <div class="telemetry"><span>SYS <b>AIPECT-ICC</b></span><span>REGION <b>PK-SOUTH</b></span><span>MODE <b>SECURE</b></span><span>LOCAL TIME <b id="clock">--:--:--</b></span><span>SCROLL <b id="scrollValue">000</b></span><span>STATUS <b class="green">NOMINAL</b></span></div>
        <section class="workspace" id="workspace"></section>
        <footer class="hud-footer"><span>AIPECT / INSTITUTIONAL COMMAND CENTER</span><span>ACCESS CONTROLLED <b>●</b></span><span>V1.0 / BUILD FOUNDATION</span></footer>
      </main>
    </div>`;
  renderSection();
  bindShell();
  startClock();
  startScene();
}

function renderSection(): void {
  const item = navItems.find((entry) => entry.id === activeSection)!;
  document.querySelectorAll<HTMLButtonElement>('[data-section]').forEach((button) => {
    button.classList.toggle('active', button.dataset.section === activeSection);
  });
  const crumb = document.querySelector<HTMLElement>('#crumb');
  if (crumb) crumb.textContent = item.label;
  const workspace = document.querySelector<HTMLElement>('#workspace');
  if (!workspace) return;

  if (activeSection === 'overview') {
    workspace.innerHTML = `
      <div class="page-heading"><div><div class="eyebrow">INSTITUTIONAL INTELLIGENCE / OVERVIEW</div><h1>Institution <span>Overview</span></h1><p>One operational picture. Every campus, department and partner network.</p></div><div class="heading-meta"><span class="live-dot"></span> LIVE SYSTEM VIEW <small>SECURE SESSION</small></div></div>
      <div class="hero-grid">
        <section class="panel globe-panel"><div class="panel-head"><div><span class="panel-kicker">NETWORK TOPOLOGY</span><h2>Institutional Network</h2></div><span class="panel-code">3D / NODE MAP</span></div><div class="scene-wrap"><canvas id="networkScene" aria-label="Interactive institutional network visualization"></canvas><div class="scene-label top-left">AIPECT NETWORK <b>● ACTIVE</b></div><div class="scene-label bottom-right">NODES / SYNTHETIC VIEW</div></div><div class="network-legend"><span><i class="dot cyan"></i> Campuses</span><span><i class="dot blue"></i> Partners</span><span><i class="dot green"></i> Core</span></div></section>
        <section class="panel status-panel"><div class="panel-head"><div><span class="panel-kicker">SYSTEM STATUS</span><h2>Operational Readiness</h2></div><span class="status-chip">GUARDED</span></div><div class="readiness"><div class="readiness-ring"><div><strong>--</strong><small>NO DATA</small></div></div><div class="readiness-copy"><b>Awaiting verified records</b><p>Live indicators appear after an authorized account and institution data are connected.</p></div></div><div class="status-list"><div><span>Authentication</span><b id="authStatus">CHECKING</b></div><div><span>Database access</span><b>RULE-RESTRICTED</b></div><div><span>App Check</span><b id="appCheckStatus">REVIEW REQUIRED</b></div></div></section>
      </div>
      <div class="section-strip"><div><span class="panel-kicker">INSTITUTIONAL DOMAINS</span><h2>Command Modules</h2></div><span class="section-note">SELECT A DOMAIN TO OPEN ITS WORKSPACE</span></div>
      <div class="module-grid">${navItems.filter((entry) => entry.id !== 'overview').map((entry, index) => `<button class="module-card" data-section="${entry.id}"><div class="module-top"><span class="module-icon">${icon(entry.id)}</span><small>0${index + 1} / DOMAIN</small></div><h3>${entry.label}</h3><p>${entry.description}</p><span class="module-open">OPEN WORKSPACE <b>↗</b></span></button>`).join('')}</div>
      <div class="panel security-banner"><div class="shield-icon">${icon('security')}</div><div><b>Security-first data access</b><p>Records remain unavailable until Firebase Authentication, custom claims, App Check and Firestore rules are configured and verified.</p></div><button class="text-action" data-section="security">REVIEW SECURITY →</button></div>
    `;
  } else if (activeSection === 'campuses' || activeSection === 'partners') {
    renderStructureWorkspace(item);
    void loadStructureRecords();
  } else {
    workspace.innerHTML = `
      <div class="page-heading"><div><div class="eyebrow">INSTITUTIONAL SYSTEMS / ${item.group}</div><h1>${item.label}</h1><p>${item.description}</p></div><div class="heading-meta"><span class="live-dot"></span> MODULE READY <small>DATA ACCESS CONTROLLED</small></div></div>
      <section class="panel module-workspace"><div class="module-workspace-icon">${icon(item.id)}</div><span class="panel-kicker">WORKSPACE INITIALIZATION</span><h2>${item.label}</h2><p>This module is included in the migration map. Its existing workflows will be connected to the new typed data layer after the source module audit.</p><div class="workspace-state"><span class="pulse"></span> SECURE FOUNDATION ACTIVE <b>DATA NOT CONNECTED</b></div><button class="back-action" data-section="overview">← RETURN TO INSTITUTION OVERVIEW</button></section>
    `;
  }
}


function htmlSafe(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, function (ch) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string,string>)[ch] || ch;
  });
}

function renderStructureWorkspace(item: NavItem): void {
  const workspace = document.querySelector<HTMLElement>('#workspace');
  if (!workspace) return;
  const isCampus = activeSection === 'campuses';
  workspace.innerHTML = '<div class="page-heading"><div><div class="eyebrow">INSTITUTIONAL STRUCTURE</div><h1>' + item.label + '</h1><p>' + item.description + '</p></div><div class="heading-meta"><span class="live-dot"></span> VERIFIED SESSION <small>READ-ONLY / RULE CONTROLLED</small></div></div>' +
    '<div class="structure-summary"><article class="panel structure-stat"><span class="panel-kicker">TOTAL RECORDS</span><strong id="structureTotal">—</strong><small>Authorized records only</small></article><article class="panel structure-stat"><span class="panel-kicker">ACTIVE RECORDS</span><strong id="structureActive">—</strong><small>Current status</small></article><article class="panel structure-stat"><span class="panel-kicker">CLASSIFICATIONS</span><strong id="structureTypes">—</strong><small>Distinct categories/domains</small></article></div>' +
    '<section class="panel structure-panel"><div class="structure-toolbar"><div><span class="panel-kicker">' + (isCampus ? 'CAMPUS REGISTER' : 'PARTNER REGISTER') + '</span><h2>' + (isCampus ? 'Campus Directory' : 'Partner Directory') + '</h2></div><div class="structure-tools"><input id="structureSearch" type="search" maxlength="100" placeholder="Search records…" aria-label="Search records"><button class="refresh-button" id="structureRefresh" type="button">↻ REFRESH</button></div></div><div class="structure-filterline"><span id="structureResultCount">Loading authorized records…</span><span>LIVE FIRESTORE READ / NO SAMPLE DATA</span></div><div id="structureContent" class="structure-content"><div class="structure-loading"><span class="pulse"></span> REQUESTING AUTHORIZED RECORDS…</div></div></section>' +
    '<div class="structure-note"><b>ACCESS BOUNDARY</b><span>Records are scoped by verified organization, role and campus claims. Create, edit and delete remain disabled until rules and audit workflows are tested.</span></div>';
  document.querySelector<HTMLInputElement>('#structureSearch')?.addEventListener('input', renderStructureRows);
  document.querySelector<HTMLButtonElement>('#structureRefresh')?.addEventListener('click', function () { void loadStructureRecords(); });
}

async function loadStructureRecords(): Promise<void> {
  const requestId = ++structureRequest;
  const isCampus = activeSection === 'campuses';
  const content = document.querySelector<HTMLElement>('#structureContent');
  if (!content || !db || !currentOrgId) return;
  const firestore = db;
  content.innerHTML = '<div class="structure-loading"><span class="pulse"></span> LOADING AUTHORIZED RECORDS…</div>';
  try {
    if (isCampus) {
      let rows: CampusRecord[] = [];
      if (['platform_owner', 'org_admin'].includes(currentRole)) {
        const snap = await getDocs(collection(firestore, 'organizations', currentOrgId, 'campuses'));
        rows = snap.docs.flatMap((entry) => isCampusRecord(entry.data(), entry.id, currentOrgId) ? [{ ...entry.data(), id: entry.id } as CampusRecord] : []);
      } else {
        const snaps = await Promise.all(currentCampusIds.slice(0, 100).map((id) => getDoc(doc(firestore, 'organizations', currentOrgId, 'campuses', id))));
        rows = snaps.flatMap((entry) => entry.exists() && isCampusRecord(entry.data(), entry.id, currentOrgId) ? [{ ...entry.data(), id: entry.id } as CampusRecord] : []);
      }
      if (requestId !== structureRequest) return;
      campusRecords = rows.sort((a,b) => a.name.localeCompare(b.name));
    } else {
      const snap = await getDocs(collection(firestore, 'organizations', currentOrgId, 'partners'));
      if (requestId !== structureRequest) return;
      partnerRecords = snap.docs.flatMap((entry) => isPartnerRecord(entry.data(), entry.id, currentOrgId) ? [{ ...entry.data(), id: entry.id } as PartnerRecord] : []).sort((a,b) => a.name.localeCompare(b.name));
    }
    renderStructureRows();
  } catch (error) {
    if (requestId !== structureRequest) return;
    console.error('Institution structure read failed', error);
    const msg = error instanceof Error && error.message.toLowerCase().includes('permission') ? 'Your verified role does not currently have permission to view these records.' : 'The secure data request failed. Check the connection and Firestore Security Rules.';
    content.innerHTML = '<div class="structure-empty"><b>AUTHORIZED DATA UNAVAILABLE</b><p>' + htmlSafe(msg) + '</p><small>No fallback or demo records have been displayed.</small></div>';
    const count = document.querySelector<HTMLElement>('#structureResultCount');
    if (count) count.textContent = 'Access check failed';
  }
}

function renderStructureRows(): void {
  const isCampus = activeSection === 'campuses';
  const search = (document.querySelector<HTMLInputElement>('#structureSearch')?.value ?? '').trim().toLowerCase();
  const content = document.querySelector<HTMLElement>('#structureContent');
  if (!content) return;
  const all: Array<CampusRecord | PartnerRecord> = isCampus ? campusRecords : partnerRecords;
  const rows = all.filter((row) => {
    const values = isCampus
      ? [row.name, row.code, (row as CampusRecord).city, (row as CampusRecord).country, ...(row as CampusRecord).domains, ...(row as CampusRecord).tracks.map((track) => track.name)]
      : [row.name, row.code, (row as PartnerRecord).city, (row as PartnerRecord).country, (row as PartnerRecord).category, (row as PartnerRecord).contactName];
    return values.some((value) => String(value ?? '').toLowerCase().includes(search));
  });
  const set = (selector: string, value: number | string) => { const node = document.querySelector<HTMLElement>(selector); if (node) node.textContent = String(value); };
  set('#structureTotal', all.length);
  set('#structureActive', all.filter((row) => row.status === 'active').length);
  set('#structureTypes', isCampus ? new Set(campusRecords.flatMap((row) => row.domains)).size : new Set(partnerRecords.map((row) => row.category)).size);
  set('#structureResultCount', rows.length + ' of ' + all.length + ' authorized records');
  if (!rows.length) {
    content.innerHTML = '<div class="structure-empty"><b>' + (all.length ? 'NO MATCHING RECORDS' : 'NO AUTHORIZED RECORDS FOUND') + '</b><p>' + (all.length ? 'Try another search term.' : 'No records are visible in this account scope yet. No sample records are generated.') + '</p></div>';
    return;
  }
  const body = rows.map((entry) => {
    if (isCampus) {
      const row = entry as CampusRecord;
      return '<tr data-record-id="' + htmlSafe(row.id) + '"><td><b>' + htmlSafe(row.name) + '</b><small>' + htmlSafe(row.code) + '</small></td><td>' + (row.domains.map((x) => '<span class="type-tag">' + htmlSafe(x) + '</span>').join(' ') || '—') + '</td><td>' + (row.tracks.length ? row.tracks.map((x) => htmlSafe(x.name)).join(', ') : '—') + '</td><td>' + htmlSafe([row.city,row.country].filter(Boolean).join(', ') || '—') + '</td><td><span class="record-status ' + htmlSafe(row.status) + '">' + htmlSafe(row.status) + '</span></td></tr>';
    }
    const row = entry as PartnerRecord;
    return '<tr data-record-id="' + htmlSafe(row.id) + '"><td><b>' + htmlSafe(row.name) + '</b><small>' + htmlSafe(row.code) + '</small></td><td><span class="type-tag">' + htmlSafe(row.category) + '</span></td><td>' + (row.linkedCampusIds.length ? row.linkedCampusIds.length + ' linked' : '—') + '</td><td>' + htmlSafe(row.agreementStatus ?? 'not set') + '</td><td><span class="record-status ' + htmlSafe(row.status) + '">' + htmlSafe(row.status) + '</span></td></tr>';
  }).join('');
  const headings = isCampus ? '<th>Campus</th><th>Domains</th><th>Tracks</th><th>Location</th><th>Status</th>' : '<th>Partner</th><th>Category</th><th>Linked campuses</th><th>Agreement</th><th>Status</th>';
  content.innerHTML = '<div class="structure-table-wrap"><table class="structure-table"><thead><tr>' + headings + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  content.querySelectorAll<HTMLTableRowElement>('tr[data-record-id]').forEach((row) => {
    row.tabIndex = 0;
    row.setAttribute('role', 'button');
    row.setAttribute('aria-label', 'Open record details');
    row.addEventListener('click', () => openStructureDetail(row.dataset.recordId ?? '', isCampus));
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openStructureDetail(row.dataset.recordId ?? '', isCampus);
      }
    });
  });
}

function openStructureDetail(id: string, isCampus: boolean): void {
  if (!id) return;
  const record = isCampus ? campusRecords.find((item) => item.id === id) : partnerRecords.find((item) => item.id === id);
  if (!record) return;
  const details: Array<[string, string]> = isCampus ? [
    ['Campus name', record.name], ['Campus code', record.code], ['Status', record.status],
    ['Domains', (record as CampusRecord).domains.join(', ') || '—'],
    ['Tracks', (record as CampusRecord).tracks.map((track) => track.name + ' (' + track.status + ')').join(', ') || '—'],
    ['Primary domain', (record as CampusRecord).primaryDomain ?? '—'],
    ['Timezone', (record as CampusRecord).timezone], ['City', (record as CampusRecord).city ?? '—'],
    ['Country', (record as CampusRecord).country ?? '—'], ['Organization', currentOrgId]
  ] : [
    ['Partner name', record.name], ['Partner code', record.code], ['Category', (record as PartnerRecord).category],
    ['Status', record.status], ['Agreement', (record as PartnerRecord).agreementStatus ?? '—'],
    ['Contact person', (record as PartnerRecord).contactName ?? '—'],
    ['Contact email', (record as PartnerRecord).contactEmail ?? '—'],
    ['Website', (record as PartnerRecord).website ?? '—'],
    ['Linked campus IDs', (record as PartnerRecord).linkedCampusIds.join(', ') || '—'],
    ['City', (record as PartnerRecord).city ?? '—'], ['Country', (record as PartnerRecord).country ?? '—']
  ];
  const existing = document.querySelector<HTMLElement>('#structureDetail');
  existing?.remove();
  const panel = document.createElement('section');
  panel.id = 'structureDetail';
  panel.className = 'structure-detail panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'structureDetailTitle');
  panel.innerHTML = '<div class="detail-heading"><div><span class="panel-kicker">RECORD INSPECTION / READ ONLY</span><h2 id="structureDetailTitle">' + htmlSafe(record.name) + '</h2></div><button type="button" class="refresh-button" id="closeStructureDetail" aria-label="Close details">CLOSE ×</button></div>' +
    '<div class="detail-grid">' + details.map(([label, value]) => '<div class="detail-field"><small>' + htmlSafe(label) + '</small><b>' + htmlSafe(value) + '</b></div>').join('') + '</div>' +
    '<div class="detail-footnote">SOURCE: FIRESTORE · ORGANIZATION-SCOPED · NO WRITE PERMISSION</div>';
  document.querySelector('#workspace')?.append(panel);
  panel.querySelector<HTMLButtonElement>('#closeStructureDetail')?.addEventListener('click', () => panel.remove());
}


function bindShell(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-section]').forEach((button) => {
    button.addEventListener('click', () => {
      const next = button.dataset.section as SectionId | undefined;
      if (next && navItems.some((item) => item.id === next)) {
        activeSection = next;
        renderSection();
        document.querySelector('#sidebar')?.classList.remove('open');
      }
    });
  });
  document.querySelector('#menuToggle')?.addEventListener('click', () => document.querySelector('#sidebar')?.classList.toggle('open'));
  document.querySelector('#logoutButton')?.addEventListener('click', () => { if (auth) void signOut(auth); });
  window.addEventListener('scroll', () => {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const value = Math.round((scrollY / max) * 100);
    const el = document.querySelector<HTMLElement>('#scrollValue');
    if (el) el.textContent = String(value).padStart(3, '0');
  }, { passive: true });
}

function startClock(): void {
  const update = () => {
    const el = document.querySelector<HTMLElement>('#clock');
    if (el) el.textContent = new Intl.DateTimeFormat('en-PK', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Karachi' }).format(new Date());
  };
  update();
  window.setInterval(update, 1000);
}

function startScene(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#networkScene');
  if (!canvas) return;
  try {
    scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0, 8);
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
    const group = new THREE.Group();
    scene.add(group);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 2), new THREE.MeshBasicMaterial({ color: 0x0d3348, wireframe: true, transparent: true, opacity: .65 }));
    group.add(core);
    const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(.82, 1), new THREE.MeshBasicMaterial({ color: 0x55e7ed, wireframe: true, transparent: true, opacity: .18 }));
    group.add(inner);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x55e7ed, transparent: true, opacity: .32, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, .006, 8, 120), ringMaterial);
    ring.rotation.x = 1.1; group.add(ring);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const y = Math.sin(a * 2) * .72;
      const point = new THREE.Vector3(Math.cos(a) * 2.25, y, Math.sin(a) * .8);
      const node = new THREE.Mesh(new THREE.SphereGeometry(i % 3 === 0 ? .075 : .045, 12, 12), new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0x55e7ed : 0x7198ff }));
      node.position.copy(point); group.add(node);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), point]), new THREE.LineBasicMaterial({ color: 0x55e7ed, transparent: true, opacity: .26 }));
      group.add(line);
    }
    const starsGeometry = new THREE.BufferGeometry();
    const starPositions = new Float32Array(450);
    for (let i = 0; i < starPositions.length; i++) starPositions[i] = (Math.random() - .5) * 12;
    starsGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    scene.add(new THREE.Points(starsGeometry, new THREE.PointsMaterial({ color: 0x6b9eb8, size: .012, transparent: true, opacity: .5 })));
    const resize = () => {
      const width = canvas.clientWidth || 600;
      const height = canvas.clientHeight || 320;
      renderer?.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const render = () => {
      animationFrame = requestAnimationFrame(render);
      if (!reduced) { group.rotation.y += .0018; group.rotation.x = Math.sin(Date.now() * .0002) * .06; }
      renderer?.render(scene!, camera);
    };
    render();
  } catch {
    canvas.classList.add('scene-unavailable');
  }
}

function renderLogin(message = ''): void {
  app.innerHTML = `
    <main class="login-screen"><div class="login-hud"><span>AIPECT / IDENTITY GATEWAY</span><span>SECURITY LEVEL 01</span></div><section class="login-card"><div class="brand login-brand"><div class="brand-mark">✳</div><div><strong>AIPECT</strong><small>INSTITUTIONAL SYSTEMS</small></div></div><div class="eyebrow">SECURE ACCESS / AUTHENTICATION</div><h1>Command Center<span> access</span></h1><p>Sign in with an authorized institutional account. Access is granted only after server-verified identity and role claims.</p><form id="loginForm" autocomplete="on"><label>Email address<input name="email" type="email" autocomplete="username" required maxlength="254" /></label><label>Password<input name="password" type="password" autocomplete="current-password" required maxlength="128" /></label><button type="submit" id="loginSubmit">AUTHENTICATE <b>→</b></button><div class="login-message" id="loginMessage" role="status">${message}</div></form><div class="login-foot"><span class="pulse"></span> ENCRYPTED AUTHENTICATION CHANNEL <small>NO PUBLIC REGISTRATION</small></div></section><div class="login-corners">ICC / FIREBASE IDENTITY / AIPECT INTERNATIONAL</div></main>`;
  const form = document.querySelector<HTMLFormElement>('#loginForm');
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = document.querySelector<HTMLButtonElement>('#loginSubmit');
    const status = document.querySelector<HTMLElement>('#loginMessage');
    if (!auth || !form) return;
    const data = new FormData(form);
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    if (!email || !password) return;
    if (submit) { submit.disabled = true; submit.textContent = 'VERIFYING IDENTITY…'; }
    if (status) status.textContent = '';
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch {
      if (status) status.textContent = 'Authentication failed. Verify your credentials or contact your system administrator.';
      if (submit) { submit.disabled = false; submit.innerHTML = 'AUTHENTICATE <b>→</b>'; }
    }
  });
}

function boot(): void {
  const firebaseAuth = auth;
  const firestore = db;
  if (!firebaseConfigured || !firebaseAuth || !firestore) {
    renderLogin(firebaseStatus());
    return;
  }
  unsubscribeAuth = onAuthStateChanged(firebaseAuth, async (user) => {
    if (!user) {
      renderLogin();
      return;
    }
    const token = await user.getIdTokenResult(true);
    const role = token.claims.role;
    const orgId = token.claims.orgId;
    const accountStatus = token.claims.accountStatus;
    if (typeof role !== 'string' || typeof orgId !== 'string' || accountStatus !== 'active') {
      await signOut(firebaseAuth);
      renderLogin('This account does not have an active institutional role. Contact your system administrator.');
      return;
    }
    currentOrgId = orgId;
    currentRole = role;
    currentCampusIds = Array.isArray(token.claims.campusIds) ? token.claims.campusIds.filter((value): value is string => typeof value === 'string').slice(0, 100) : [];
    renderShell();
    const name = user.email ?? 'Authorized user';
    const label = document.querySelector<HTMLElement>('#userLabel');
    const roleLabel = document.querySelector<HTMLElement>('#roleLabel');
    const avatar = document.querySelector<HTMLElement>('#avatar');
    const authStatus = document.querySelector<HTMLElement>('#authStatus');
    const appCheck = document.querySelector<HTMLElement>('#appCheckStatus');
    if (label) label.textContent = name;
    if (roleLabel) roleLabel.textContent = role.replaceAll('_', ' ').toUpperCase();
    if (avatar) avatar.textContent = name.charAt(0).toUpperCase();
    if (authStatus) authStatus.textContent = 'VERIFIED';
    if (appCheck) appCheck.textContent = firebaseStatus().includes('App Check setup required') ? 'NOT ENFORCED' : 'CONFIGURED';
    const connection = document.querySelector<HTMLElement>('#connectionLabel');
    if (connection) connection.textContent = 'AUTHENTICATED';
  });
}

window.addEventListener('beforeunload', () => {
  unsubscribeAuth?.();
  cancelAnimationFrame(animationFrame);
  renderer?.dispose();
});
boot();
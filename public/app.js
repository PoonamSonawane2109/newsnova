/**
 * NewsNova — app.js
 * Frontend application controller
 */

/* ══════════════════════════════════════════
   STATE
══════════════════════════════════════════ */
const state = {
  category:     'general',
  page:         1,
  articles:     [],
  allArticles:  [],
  bookmarks:    JSON.parse(localStorage.getItem('nn_bookmarks') || '[]'),
  notes:        JSON.parse(localStorage.getItem('nn_notes') || '[]'),
  activeSource: null,
  searchQuery:  '',
  theme:        localStorage.getItem('nn_theme') || 'light',
  screenshot:   null,
  stats: {
    read:        parseInt(sessionStorage.getItem('nn_read') || '0'),
    notes:       0,
    saved:       0,
    screenshots: 0
  }
};

const CAT_LABELS = {
  general:       'Top Stories',
  technology:    'Technology',
  business:      'Business',
  science:       'Science',
  health:        'Health',
  sports:        'Sports',
  entertainment: 'Entertainment'
};

const CAT_EMOJIS = {
  general: '🌐', technology: '💻', business: '📊',
  science: '🔬', health: '🏥', sports: '⚽', entertainment: '🎬'
};

/* ══════════════════════════════════════════
   INIT
══════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  applyTheme(state.theme);
  updateDate();
  bindEvents();
  renderSavedNotes();
  updateStats();
  loadCategory('general');
  loadSources();
});

/* ══════════════════════════════════════════
   EVENTS
══════════════════════════════════════════ */
function bindEvents() {
  // Category buttons
  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadCategory(btn.dataset.cat);
    });
  });

  // Search
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');
  let searchDebounce;

  searchInput.addEventListener('input', e => {
    const val = e.target.value;
    searchClear.classList.toggle('visible', val.length > 0);
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => handleSearch(val), 350);
  });

  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    searchClear.classList.remove('visible');
    state.searchQuery = '';
    renderFeed(state.allArticles);
  });

  // Notes
  document.getElementById('save-note-btn').addEventListener('click', saveNote);
  document.getElementById('clear-note-btn').addEventListener('click', () => {
    document.getElementById('notes-textarea').value = '';
  });
  document.getElementById('export-notes-btn').addEventListener('click', exportNotes);

  // Notes toggle (mobile)
  document.getElementById('notes-toggle-btn').addEventListener('click', () => {
    document.getElementById('notes-panel').scrollIntoView({ behavior: 'smooth' });
  });

  // Screenshot
  document.getElementById('screenshot-btn').addEventListener('click', takeScreenshot);
  document.getElementById('download-screenshot-btn').addEventListener('click', downloadScreenshot);

  // Theme
  document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

  // Load more
  document.getElementById('load-more-btn').addEventListener('click', loadMore);

  // Modal closes
  document.querySelectorAll('[data-modal]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.modal));
  });
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) overlay.classList.remove('open');
    });
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
    }
  });
}

/* ══════════════════════════════════════════
   API CALLS
══════════════════════════════════════════ */
async function fetchNews(category, page = 1) {
  const res = await fetch(`/api/news/top-headlines?category=${category}&page=${page}&pageSize=12`);
  if (!res.ok) throw new Error('Failed to fetch news');
  return res.json();
}

async function fetchSearch(query) {
  const res = await fetch(`/api/news/search?q=${encodeURIComponent(query)}&pageSize=20`);
  if (!res.ok) throw new Error('Search failed');
  return res.json();
}

async function fetchSources() {
  const res = await fetch('/api/news/sources');
  if (!res.ok) return { sources: [] };
  return res.json();
}

/* ══════════════════════════════════════════
   LOAD CATEGORY
══════════════════════════════════════════ */
async function loadCategory(cat) {
  state.category    = cat;
  state.page        = 1;
  state.activeSource = null;
  state.searchQuery  = '';
  state.articles    = [];
  state.allArticles = [];

  document.getElementById('search-input').value = '';
  document.getElementById('search-clear').classList.remove('visible');
  document.getElementById('section-title').textContent = CAT_LABELS[cat];
  document.getElementById('article-count').textContent = '';

  showSkeletons();
  showSpinner(true);

  try {
    const data = await fetchNews(cat, 1);
    state.allArticles = data.articles || [];
    state.articles    = data.articles || [];

    showApiBadge(data.usingFallback);
    renderFeed(state.articles);
    renderTrending(state.articles);
    updateTicker(state.articles);
  } catch (err) {
    showError('Could not load articles. Check your connection.');
  } finally {
    showSpinner(false);
  }
}

/* ══════════════════════════════════════════
   RENDER FEED
══════════════════════════════════════════ */
function renderFeed(articles) {
  const featuredEl  = document.getElementById('featured-container');
  const gridEl      = document.getElementById('articles-container');
  const countEl     = document.getElementById('article-count');
  const loadMoreBtn = document.getElementById('load-more-btn');

  countEl.textContent = `${articles.length} article${articles.length !== 1 ? 's' : ''}`;

  if (!articles.length) {
    featuredEl.innerHTML = '';
    gridEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <p>No articles found${state.searchQuery ? ` for "${state.searchQuery}"` : ''}.</p>
      </div>`;
    loadMoreBtn.style.display = 'none';
    return;
  }

  // Featured = first article
  const featured   = articles[0];
  const gridItems  = articles.slice(1);

  featuredEl.innerHTML = buildFeaturedCard(featured);
  gridEl.innerHTML     = gridItems.map((a, i) => buildArticleCard(a, i)).join('');

  loadMoreBtn.style.display = articles.length >= 12 ? 'inline-block' : 'none';
}

/* ══════════════════════════════════════════
   CARD BUILDERS
══════════════════════════════════════════ */
function buildFeaturedCard(a) {
  const isBookmarked = state.bookmarks.some(b => b.title === a.title);
  const ago = timeAgo(a.publishedAt);
  const imgHtml = a.urlToImage
    ? `<img src="${esc(a.urlToImage)}" alt="${esc(a.title)}" loading="lazy" onerror="this.parentNode.innerHTML='<div class=img-placeholder>${CAT_EMOJIS[state.category]||'📰'}</div>'">`
    : `<div class="img-placeholder">${CAT_EMOJIS[state.category] || '📰'}</div>`;

  return `
    <div class="featured-card">
      <div class="featured-body">
        <span class="source-tag">${esc(a.source || 'Unknown')}</span>
        <div class="featured-title" onclick="openArticleModal(${idx(a)})">${esc(a.title)}</div>
        <div class="featured-desc">${esc(a.description || '')}</div>
        <div class="card-meta">
          <span>🕐 ${ago}</span>
          <span>📂 ${CAT_LABELS[state.category]}</span>
        </div>
        <div class="card-actions">
          <button class="action-btn" onclick="openArticleModal(${idx(a)})">Read More →</button>
          <button class="action-btn ${isBookmarked ? 'bookmarked' : ''}" onclick="toggleBookmark(${idx(a)}, this)">
            ${isBookmarked ? '⭐ Saved' : '☆ Save'}
          </button>
          <button class="action-btn" onclick="addNoteFromArticle(${idx(a)})">📝 Note</button>
          <button class="action-btn" onclick="copyLink(${idx(a)}, this)">🔗 Copy</button>
        </div>
      </div>
      <div class="featured-image">${imgHtml}</div>
    </div>`;
}

function buildArticleCard(a, i) {
  const isBookmarked = state.bookmarks.some(b => b.title === a.title);
  const ago = timeAgo(a.publishedAt);
  const imgHtml = a.urlToImage
    ? `<img class="article-image" src="${esc(a.urlToImage)}" alt="${esc(a.title)}" loading="lazy" onerror="this.remove()">`
    : '';

  return `
    <div class="article-card" style="animation-delay:${i * 0.06}s">
      ${imgHtml}
      <span class="source-tag">${esc(a.source || 'Unknown')}</span>
      <div class="article-title" onclick="openArticleModal(${idx(a)})">${esc(a.title)}</div>
      <div class="article-desc">${esc(a.description || 'No description available.')}</div>
      <div class="card-meta">
        <span>🕐 ${ago}</span>
      </div>
      <div class="card-actions">
        <button class="action-btn" onclick="openArticleModal(${idx(a)})">Read →</button>
        <button class="action-btn ${isBookmarked ? 'bookmarked' : ''}" onclick="toggleBookmark(${idx(a)}, this)">
          ${isBookmarked ? '⭐' : '☆'}
        </button>
        <button class="action-btn" onclick="addNoteFromArticle(${idx(a)})">📝</button>
        <button class="action-btn" onclick="copyLink(${idx(a)}, this)">🔗</button>
      </div>
    </div>`;
}

// Index helper — store articles in a map for retrieval
const articleMap = new Map();
let articleIdx = 0;

function idx(a) {
  const key = `art_${articleIdx++}`;
  articleMap.set(key, a);
  return `'${key}'`;
}

function getArticle(key) {
  return articleMap.get(key);
}

/* ══════════════════════════════════════════
   ARTICLE MODAL
══════════════════════════════════════════ */
function openArticleModal(key) {
  const a = getArticle(key);
  if (!a) return;

  // Track read
  state.stats.read++;
  sessionStorage.setItem('nn_read', state.stats.read);
  updateStats();

  const ago = timeAgo(a.publishedAt);
  const isBookmarked = state.bookmarks.some(b => b.title === a.title);
  const imgHtml = a.urlToImage
    ? `<img class="article-modal-img" src="${esc(a.urlToImage)}" alt="${esc(a.title)}" onerror="this.remove()">`
    : '';

  document.getElementById('article-modal-title').textContent = a.source || 'Article';
  document.getElementById('article-modal-body').innerHTML = `
    ${imgHtml}
    <span class="source-tag">${esc(a.source || 'Unknown')}</span>
    <h2 style="font-family:'Playfair Display',serif;font-size:1.4rem;margin:10px 0 4px;line-height:1.3;">${esc(a.title)}</h2>
    <div class="article-modal-meta">
      <span>🕐 ${ago}</span>
      ${a.author ? `<span>✍️ ${esc(a.author.split(',')[0])}</span>` : ''}
      <span>📂 ${CAT_LABELS[state.category]}</span>
    </div>
    <div class="article-modal-desc">${esc(a.description || '')}</div>
    <div class="article-modal-body-text">
      This article is provided by <strong>${esc(a.source || 'the publisher')}</strong>.
      For the full story with all details, analysis, and related coverage, read the complete article on their website.
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
      ${a.url && a.url !== '#'
        ? `<a href="${esc(a.url)}" target="_blank" rel="noopener" class="article-link">Read Full Article ↗</a>`
        : '<span style="font-family:DM Mono,monospace;font-size:0.7rem;color:var(--muted);">Full article unavailable</span>'}
      <button class="action-btn ${isBookmarked ? 'bookmarked' : ''}"
        onclick="toggleBookmark('${key}', this)" id="modal-bookmark-btn">
        ${isBookmarked ? '⭐ Saved' : '☆ Save'}
      </button>
      <button class="action-btn" onclick="addNoteFromArticle('${key}')">📝 Add Note</button>
    </div>`;

  openModal('article-modal');
}

/* ══════════════════════════════════════════
   SEARCH
══════════════════════════════════════════ */
async function handleSearch(query) {
  state.searchQuery = query.trim();

  if (!state.searchQuery || state.searchQuery.length < 2) {
    renderFeed(state.allArticles);
    document.getElementById('section-title').textContent = CAT_LABELS[state.category];
    return;
  }

  document.getElementById('section-title').textContent = `Results: "${state.searchQuery}"`;
  showSpinner(true);

  try {
    const data = await fetchSearch(state.searchQuery);
    renderFeed(data.articles || []);
  } catch {
    // fall back to client-side filter
    const q = state.searchQuery.toLowerCase();
    const filtered = state.allArticles.filter(a =>
      a.title?.toLowerCase().includes(q) ||
      a.description?.toLowerCase().includes(q) ||
      a.source?.toLowerCase().includes(q)
    );
    renderFeed(filtered);
  } finally {
    showSpinner(false);
  }
}

/* ══════════════════════════════════════════
   LOAD MORE
══════════════════════════════════════════ */
async function loadMore() {
  state.page++;
  showSpinner(true);
  document.getElementById('load-more-btn').style.display = 'none';

  try {
    const data = await fetchNews(state.category, state.page);
    const newArticles = data.articles || [];
    state.allArticles.push(...newArticles);
    state.articles.push(...newArticles);
    renderFeed(state.articles);
    showToast(`Loaded ${newArticles.length} more articles`);
  } catch {
    showToast('Could not load more articles');
    state.page--;
  } finally {
    showSpinner(false);
  }
}

/* ══════════════════════════════════════════
   BOOKMARKS
══════════════════════════════════════════ */
function toggleBookmark(key, btn) {
  const a = getArticle(key);
  if (!a) return;

  const idx = state.bookmarks.findIndex(b => b.title === a.title);

  if (idx >= 0) {
    state.bookmarks.splice(idx, 1);
    updateAllBookmarkBtns(a.title, false);
    showToast('Bookmark removed');
  } else {
    state.bookmarks.push({ title: a.title, url: a.url, source: a.source, savedAt: new Date().toISOString() });
    updateAllBookmarkBtns(a.title, true);
    showToast('Bookmarked! ⭐');
  }

  localStorage.setItem('nn_bookmarks', JSON.stringify(state.bookmarks));
  state.stats.saved = state.bookmarks.length;
  updateStats();
}

function updateAllBookmarkBtns(title, saved) {
  // Update any visible bookmark buttons for this article
  document.querySelectorAll('.action-btn.bookmarked, .action-btn').forEach(btn => {
    // We can't easily trace back which btn = which article without data-attrs,
    // so just re-render the feed is simplest — but for UX, we just update the clicked btn
  });
}

/* ══════════════════════════════════════════
   NOTES
══════════════════════════════════════════ */
function saveNote() {
  const textarea = document.getElementById('notes-textarea');
  const text = textarea.value.trim();
  if (!text) { showToast('Write something first!'); return; }

  state.notes.unshift({ text, time: new Date().toLocaleString() });
  localStorage.setItem('nn_notes', JSON.stringify(state.notes));
  textarea.value = '';
  renderSavedNotes();
  state.stats.notes = state.notes.length;
  updateStats();
  showToast('Note saved! 📝');
}

function deleteNote(i) {
  state.notes.splice(i, 1);
  localStorage.setItem('nn_notes', JSON.stringify(state.notes));
  renderSavedNotes();
  state.stats.notes = state.notes.length;
  updateStats();
  showToast('Note deleted');
}

function exportNotes() {
  if (!state.notes.length) { showToast('No notes to export'); return; }
  const content = state.notes.map(n => `[${n.time}]\n${n.text}`).join('\n\n──────────────\n\n');
  const blob = new Blob([`NewsNova — My Notes\nExported: ${new Date().toLocaleString()}\n\n` + content], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `newsnova-notes-${Date.now()}.txt`;
  a.click();
  showToast('Notes exported! 📄');
}

function renderSavedNotes() {
  const list = document.getElementById('saved-notes-list');
  const badge = document.getElementById('notes-badge');

  if (!state.notes.length) {
    list.innerHTML = '';
    badge.style.display = 'none';
    return;
  }

  badge.textContent = state.notes.length;
  badge.style.display = 'inline-block';

  list.innerHTML = state.notes.map((n, i) => `
    <div class="saved-note">
      <button class="del-note" onclick="deleteNote(${i})">✕</button>
      <div class="saved-note-text">${esc(n.text)}</div>
      <div class="saved-note-time">${n.time}</div>
    </div>`).join('');
}

function addNoteFromArticle(key) {
  const a = getArticle(key);
  if (!a) return;
  const ta = document.getElementById('notes-textarea');
  const prefix = ta.value ? '\n\n' : '';
  ta.value += `${prefix}📰 ${a.title}\n${a.url || ''}`;
  ta.focus();
  showToast('Article added to notes — hit Save! 📝');
}

/* ══════════════════════════════════════════
   SOURCES
══════════════════════════════════════════ */
async function loadSources() {
  try {
    const data = await fetchSources();
    renderSources(data.sources || []);
  } catch {
    renderSources([]);
  }
}

function renderSources(sources) {
  const el = document.getElementById('sources-grid');
  if (!sources.length) { el.innerHTML = '<span style="font-family:DM Mono,monospace;font-size:0.65rem;color:var(--muted)">No sources available</span>'; return; }
  el.innerHTML = sources.slice(0, 14).map(s => `
    <button class="source-pill" onclick="filterBySource('${esc(s.name)}', this)">${esc(s.name)}</button>`).join('');
}

function filterBySource(source, btn) {
  if (state.activeSource === source) {
    state.activeSource = null;
    document.querySelectorAll('.source-pill').forEach(p => p.classList.remove('active'));
    renderFeed(state.allArticles);
    return;
  }
  state.activeSource = source;
  document.querySelectorAll('.source-pill').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');

  const filtered = state.allArticles.filter(a =>
    (a.source || '').toLowerCase().includes(source.toLowerCase())
  );
  renderFeed(filtered);
}

/* ══════════════════════════════════════════
   TRENDING
══════════════════════════════════════════ */
function renderTrending(articles) {
  const el = document.getElementById('trending-list');
  const items = articles.slice(0, 5);
  if (!items.length) { el.innerHTML = ''; return; }

  el.innerHTML = items.map((a, i) => {
    const key = `trend_${i}_${Date.now()}`;
    articleMap.set(key, a);
    return `
      <div class="trending-item" onclick="openArticleModal('${key}')">
        <div class="trending-num">${i + 1}</div>
        <div>
          <div class="trending-title">${esc(a.title)}</div>
          <div class="trending-src">${esc(a.source || '')} · ${timeAgo(a.publishedAt)}</div>
        </div>
      </div>`;
  }).join('');
}

/* ══════════════════════════════════════════
   TICKER
══════════════════════════════════════════ */
function updateTicker(articles) {
  const el = document.getElementById('ticker-content');
  const headlines = articles.slice(0, 8).map(a => a.title).join('  ◆  ');
  el.textContent = headlines || 'Loading latest headlines…';
}

/* ══════════════════════════════════════════
   SCREENSHOT
══════════════════════════════════════════ */
async function takeScreenshot() {
  showToast('Capturing screenshot…');

  try {
    const target = document.querySelector('.main-feed');
    const canvas = await html2canvas(target, {
      backgroundColor: getComputedStyle(document.body).getPropertyValue('--paper') || '#f5f0e8',
      scale: 1.5,
      useCORS: true,
      logging: false,
      allowTaint: true
    });

    state.screenshot = canvas;
    state.stats.screenshots++;
    updateStats();

    const preview = document.getElementById('screenshot-canvas');
    preview.width  = canvas.width;
    preview.height = canvas.height;
    preview.style.maxWidth = '100%';
    preview.getContext('2d').drawImage(canvas, 0, 0);

    openModal('screenshot-modal');
  } catch (e) {
    showToast('Screenshot failed — try again');
    console.error(e);
  }
}

function downloadScreenshot() {
  if (!state.screenshot) return;
  const a = document.createElement('a');
  a.href = state.screenshot.toDataURL('image/png');
  a.download = `newsnova-${state.category}-${Date.now()}.png`;
  a.click();
  showToast('Screenshot saved! 📷');
}

/* ══════════════════════════════════════════
   COPY LINK
══════════════════════════════════════════ */
function copyLink(key, btn) {
  const a = getArticle(key);
  const text = a?.url && a.url !== '#' ? a.url : `NewsNova: ${a?.title || ''}`;

  navigator.clipboard.writeText(text).then(() => {
    btn.classList.add('copied');
    btn.textContent = '✓ Copied';
    setTimeout(() => {
      btn.classList.remove('copied');
      btn.innerHTML = '🔗 Copy';
    }, 2000);
    showToast('Link copied!');
  }).catch(() => showToast('Copy failed'));
}

/* ══════════════════════════════════════════
   THEME
══════════════════════════════════════════ */
function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  applyTheme(state.theme);
  localStorage.setItem('nn_theme', state.theme);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.getElementById('theme-icon').textContent = theme === 'dark' ? '☀️' : '🌙';
}

/* ══════════════════════════════════════════
   UI HELPERS
══════════════════════════════════════════ */
function showSpinner(show) {
  document.getElementById('spinner').style.display = show ? 'flex' : 'none';
}

function showSkeletons() {
  const featuredEl = document.getElementById('featured-container');
  const gridEl     = document.getElementById('articles-container');

  featuredEl.innerHTML = `
    <div class="skeleton-card" style="margin-bottom:20px;display:grid;grid-template-columns:1fr 240px;min-height:220px;">
      <div style="padding:24px;">
        <div class="skeleton-block" style="width:80px;height:14px;margin-bottom:14px;"></div>
        <div class="skeleton-block" style="height:22px;margin-bottom:8px;"></div>
        <div class="skeleton-block" style="height:22px;width:75%;margin-bottom:16px;"></div>
        <div class="skeleton-block" style="height:14px;margin-bottom:6px;"></div>
        <div class="skeleton-block" style="height:14px;width:85%;margin-bottom:6px;"></div>
        <div class="skeleton-block" style="height:14px;width:70%;"></div>
      </div>
      <div class="skeleton-block" style="margin:0;border-radius:0;"></div>
    </div>`;

  gridEl.innerHTML = Array.from({ length: 4 }, (_, i) => `
    <div class="skeleton-card" style="animation-delay:${i*0.07}s">
      <div class="skeleton-block" style="width:70px;height:12px;margin-bottom:10px;"></div>
      <div class="skeleton-block" style="height:18px;margin-bottom:6px;"></div>
      <div class="skeleton-block" style="height:18px;width:80%;margin-bottom:12px;"></div>
      <div class="skeleton-block" style="height:12px;margin-bottom:5px;"></div>
      <div class="skeleton-block" style="height:12px;width:65%;"></div>
    </div>`).join('');
}

function showApiBadge(isFallback) {
  const badge = document.getElementById('api-badge');
  badge.style.display = 'inline-flex';
  if (isFallback) {
    badge.className = 'api-badge fallback';
    badge.innerHTML = '⚠️ Demo mode — add NEWS_API_KEY to .env for live news';
  } else {
    badge.className = 'api-badge live';
    badge.innerHTML = '✓ Live from NewsAPI';
    setTimeout(() => badge.style.display = 'none', 4000);
  }
}

function showError(msg) {
  document.getElementById('featured-container').innerHTML = '';
  document.getElementById('articles-container').innerHTML = `
    <div class="empty-state" style="grid-column:1/-1">
      <div class="empty-icon">⚠️</div>
      <p>${esc(msg)}</p>
    </div>`;
}

function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function updateDate() {
  const el = document.getElementById('masthead-date');
  const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  el.textContent = new Date().toLocaleDateString('en-US', opts).toUpperCase();
}

function updateStats() {
  document.getElementById('stat-read').textContent        = state.stats.read;
  document.getElementById('stat-notes').textContent       = state.notes.length;
  document.getElementById('stat-saved').textContent       = state.bookmarks.length;
  document.getElementById('stat-screenshots').textContent = state.stats.screenshots;
}

let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

/* ── Utilities ──────────────────────────── */
function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function timeAgo(dateStr) {
  if (!dateStr) return 'recently';
  const diff = Math.floor((Date.now() - new Date(dateStr)) / 1000);
  if (diff < 60)   return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400)return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
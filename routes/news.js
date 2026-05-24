/**
 * NewsNova — routes/news.js
 * Proxies requests to NewsAPI with server-side caching
 */

const express   = require('express');
const axios     = require('axios');
const NodeCache = require('node-cache');

const router = express.Router();
const cache  = new NodeCache({ stdTTL: parseInt(process.env.CACHE_TTL) || 600 });

const NEWS_API_BASE = 'https://newsapi.org/v2';
const API_KEY       = process.env.NEWS_API_KEY;

// ── Fallback data when API key isn't set ────────────────────
const FALLBACK = {
  general: [
    { title: "Global Leaders Reach Landmark Climate Agreement at Emergency Summit", description: "Representatives from 190 nations convened in Geneva to sign a binding resolution mandating 60% emissions reduction by 2035, the most ambitious climate pact in history.", source: { name: "Reuters" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Historic Ceasefire Declared After Months of Diplomatic Negotiations", description: "A fragile but significant peace agreement has been brokered by UN mediators, halting hostilities in a conflict that has displaced over 3 million people.", source: { name: "BBC News" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "WHO Announces Breakthrough in Malaria Vaccine Distribution", description: "A new rapid-deployment program will deliver 500 million doses to sub-Saharan Africa over the next 18 months, potentially saving millions of lives.", source: { name: "AP News" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "IMF Revises Global Growth Forecast Upward Amid Easing Inflation", description: "The International Monetary Fund raised its 2026 growth projection to 3.4%, citing resilient consumer spending and easing monetary pressures.", source: { name: "Financial Times" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Ancient Civilisation Discovered Beneath Saharan Sands", description: "Archaeologists using satellite imaging have uncovered the remains of a sophisticated urban society dating back 8,000 years.", source: { name: "National Geographic" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Record Voter Turnout Reported in Multiple Nations During Weekend Elections", description: "Political analysts credit digital voter registration platforms and expanded early voting periods for the historic participation rates.", source: { name: "The Guardian" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
  ],
  technology: [
    { title: "OpenAI Unveils GPT-5 with Real-Time Multimodal Reasoning Engine", description: "The latest model can process simultaneous video, audio, and text inputs while performing complex multi-step reasoning tasks, setting new benchmarks.", source: { name: "TechCrunch" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Quantum Computing Startup Achieves 10,000-Qubit Processor Milestone", description: "A California-based startup demonstrated error-corrected quantum computation at scale, bringing practical quantum advantage within reach.", source: { name: "MIT Technology Review" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "EU Passes Comprehensive AI Liability Framework, First of Its Kind", description: "The landmark legislation assigns legal responsibility to AI developers for harmful outputs and mandates transparency reports.", source: { name: "Wired" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Apple Announces Vision Pro 2 with Neural Interface Headband", description: "The next-generation spatial computing device pairs with a lightweight neural headband allowing thought-based navigation, shipping Q4 2026.", source: { name: "The Verge" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Google DeepMind's AlphaFold 4 Maps the Entire Human Proteome", description: "The updated model has predicted the structure of every protein encoded in the human genome with near-experimental accuracy.", source: { name: "Nature" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Starlink Gen 4 Delivers 10 Gbps Broadband to Remote Communities", description: "SpaceX's latest constellation is providing fiber-equivalent speeds to rural communities in 80 countries.", source: { name: "Ars Technica" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
  ],
  business: [
    { title: "NVIDIA's Market Cap Crosses $5 Trillion as AI Chip Demand Surges", description: "Fueled by unprecedented demand for its processors, NVIDIA has become the first company to reach the $5 trillion valuation threshold.", source: { name: "Wall Street Journal" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Amazon Acquires Logistics Giant in $42 Billion Deal", description: "The acquisition integrates a fleet of 200,000 delivery vehicles and proprietary last-mile routing software into Amazon's global network.", source: { name: "Bloomberg" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Federal Reserve Holds Rates Steady, Signals Two Cuts in H2 2026", description: "Chair Powell cited cooling inflation metrics and a stable labor market as justification for maintaining the current federal funds rate.", source: { name: "Reuters" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Tesla's Robotaxi Network Surpasses 1 Million Rides in Austin", description: "The fully autonomous ride-hailing service has achieved remarkable safety and profitability metrics, with national expansion planned.", source: { name: "CNBC" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Startup Economy Report: $180B Raised in Q1 2026 Globally", description: "Global venture capital activity hit its highest quarterly level since 2021, with AI infrastructure dominating deal flow.", source: { name: "Forbes" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "OPEC+ Agrees to Extend Production Cuts Through End of 2026", description: "Oil-producing nations reached consensus to maintain supply restrictions, pushing Brent crude above $92 per barrel.", source: { name: "Financial Times" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
  ],
  science: [
    { title: "James Webb Telescope Discovers Life-Sustaining Conditions on Exoplanet", description: "Spectroscopic analysis reveals atmospheric signatures consistent with biological processes — most compelling evidence for extraterrestrial life yet.", source: { name: "NASA" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Scientists Achieve Nuclear Fusion Net Energy Gain for Third Consecutive Time", description: "The National Ignition Facility delivered 3.2 megajoules from a 2.05-megajoule laser pulse, demonstrating reproducibility.", source: { name: "Science Magazine" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "CRISPR Gene Therapy Reverses Alzheimer's Progression in Clinical Trial", description: "A Phase II trial showed 73% of participants experienced measurable cognitive improvement after targeted gene editing.", source: { name: "NEJM" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "New Deep-Sea Species Discovered in Mariana Trench Expedition", description: "Marine biologists catalogued 47 previously unknown species during a three-month submersible expedition.", source: { name: "National Geographic" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Researchers Develop Carbon-Absorbing Material 1000x More Efficient Than Trees", description: "A novel metal-organic framework synthesized at MIT captures atmospheric CO₂ at ambient temperatures with unprecedented efficiency.", source: { name: "Nature Materials" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
  ],
  health: [
    { title: "Universal Cancer Vaccine Shows 90% Efficacy in Phase III Trials", description: "A personalized mRNA vaccine platform that trains the immune system to recognize tumor cells showed results across 12 cancer types.", source: { name: "Lancet" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "WHO Declares End of Mpox Emergency as Cases Fall 95%", description: "Global vaccination campaigns and improved surveillance have nearly eliminated active outbreaks worldwide.", source: { name: "WHO" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "AI Dermatology App Matches Specialist Accuracy in Skin Cancer Detection", description: "A deep learning system trained on 4 million images achieved 96.1% sensitivity in identifying malignant melanoma.", source: { name: "JAMA" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Study Links Ultra-Processed Foods to Accelerated Cellular Aging", description: "A 20-year cohort study found high ultra-processed food consumption correlates with telomere lengths equivalent to 7 additional aging years.", source: { name: "Harvard Health" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Mental Health App Reduces Adolescent Anxiety by 40% in Randomised Study", description: "A CBT-based digital therapeutics platform showed sustained improvement in anxiety scores among teenagers over 12 weeks.", source: { name: "Lancet Digital Health" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
  ],
  sports: [
    { title: "India Claims First FIFA World Cup Qualification in History", description: "A stunning 2-0 victory over South Korea in the Asian qualifiers sent India to the 2026 World Cup, triggering nationwide celebrations.", source: { name: "ESPN" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Novak Djokovic Wins Record 25th Grand Slam Title at Roland Garros", description: "The 38-year-old Serbian legend defied expectations with a dominant five-set final, cementing his GOAT status.", source: { name: "BBC Sport" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Golden State Warriors Clinch NBA Championship in Game 7 Thriller", description: "Stephen Curry's 52-point masterpiece sealed a dynasty-defining seventh championship for the Warriors franchise.", source: { name: "NBA.com" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Max Verstappen Secures 5th Consecutive F1 Drivers Championship", description: "The Dutch driver clinched the title with three races to spare, Red Bull's engineering proving insurmountable.", source: { name: "Formula 1" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Olympics 2028 LA Tickets Sell Out in Record 12 Minutes", description: "Demand for the Los Angeles Summer Games exceeded all previous records, with 18 million concurrent users at ticket launch.", source: { name: "Reuters" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
  ],
  entertainment: [
    { title: "Christopher Nolan's 'Odyssey' Earns $600M Opening Weekend", description: "The ambitious space epic set a new global box office record, praised for innovative storytelling and practical-effects cinematography.", source: { name: "Variety" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Beyoncé's 'Renaissance III' Breaks Streaming Records on Day One", description: "The third installment generated 1.2 billion streams within 24 hours of release, shattering the previous single-day record.", source: { name: "Rolling Stone" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Netflix Announces Season 3 of 'Squid Game' with Global Casting Call", description: "The streaming giant confirmed a third season with a reality competition twist, inviting fan applications worldwide.", source: { name: "Hollywood Reporter" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Cannes 2026: Indian Film 'Ek Nadi' Wins Palme d'Or", description: "Director Payal Kapadia's acclaimed drama became the first Indian film to win Cannes' top prize in 40 years.", source: { name: "IndieWire" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
    { title: "Taylor Swift's Eras Tour 2.0 Becomes Highest-Grossing Concert Series Ever", description: "The updated tour surpassed $2.5 billion in total revenue, making it the most commercially successful music tour in history.", source: { name: "Billboard" }, publishedAt: new Date().toISOString(), url: "#", urlToImage: null },
  ]
};

// ── Helper: fetch with cache ────────────────────────────────
async function fetchCached(key, fn) {
  const cached = cache.get(key);
  if (cached) return { data: cached, fromCache: true };
  const data = await fn();
  cache.set(key, data);
  return { data, fromCache: false };
}

// ── Helper: format NewsAPI articles ────────────────────────
function formatArticles(articles) {
  return articles
    .filter(a => a.title && a.title !== '[Removed]')
    .map(a => ({
      title:       a.title,
      description: a.description || 'No description available.',
      source:      a.source?.name || 'Unknown',
      publishedAt: a.publishedAt,
      url:         a.url,
      urlToImage:  a.urlToImage,
      author:      a.author
    }));
}

// ── GET /api/news/top-headlines?category=general&page=1 ─────
router.get('/top-headlines', async (req, res, next) => {
  const { category = 'general', page = 1, pageSize = 10 } = req.query;
  const cacheKey = `headlines_${category}_p${page}`;

  // Use fallback if no API key
  if (!API_KEY || API_KEY === 'your_newsapi_key_here') {
    const fallback = FALLBACK[category] || FALLBACK.general;
    return res.json({
      status: 'ok',
      articles: fallback,
      totalResults: fallback.length,
      fromCache: false,
      usingFallback: true
    });
  }

  try {
    const { data, fromCache } = await fetchCached(cacheKey, async () => {
      const resp = await axios.get(`${NEWS_API_BASE}/top-headlines`, {
        params: { apiKey: API_KEY, category, country: 'us', page, pageSize },
        timeout: 8000
      });
      return formatArticles(resp.data.articles || []);
    });

    res.json({ status: 'ok', articles: data, fromCache, usingFallback: false });
  } catch (err) {
    // On API failure, serve fallback silently
    const fallback = FALLBACK[category] || FALLBACK.general;
    res.json({
      status: 'ok',
      articles: fallback,
      fromCache: false,
      usingFallback: true,
      apiError: err.response?.data?.message || err.message
    });
  }
});

// ── GET /api/news/search?q=...&page=1 ──────────────────────
router.get('/search', async (req, res, next) => {
  const { q, page = 1, pageSize = 20, sortBy = 'publishedAt' } = req.query;

  if (!q || q.trim().length < 2) {
    return res.status(400).json({ error: 'Query must be at least 2 characters.' });
  }

  if (!API_KEY || API_KEY === 'your_newsapi_key_here') {
    // Search fallback data
    const all = Object.values(FALLBACK).flat();
    const q_lc = q.toLowerCase();
    const results = all.filter(a =>
      a.title.toLowerCase().includes(q_lc) ||
      (a.description || '').toLowerCase().includes(q_lc) ||
      a.source.name.toLowerCase().includes(q_lc)
    );
    return res.json({ status: 'ok', articles: results, totalResults: results.length, usingFallback: true });
  }

  const cacheKey = `search_${q}_p${page}_${sortBy}`;

  try {
    const { data, fromCache } = await fetchCached(cacheKey, async () => {
      const resp = await axios.get(`${NEWS_API_BASE}/everything`, {
        params: { apiKey: API_KEY, q, page, pageSize, sortBy, language: 'en' },
        timeout: 8000
      });
      return formatArticles(resp.data.articles || []);
    });

    res.json({ status: 'ok', articles: data, fromCache, usingFallback: false });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/news/sources ───────────────────────────────────
router.get('/sources', async (req, res, next) => {
  const { category } = req.query;
  const cacheKey = `sources_${category || 'all'}`;

  if (!API_KEY || API_KEY === 'your_newsapi_key_here') {
    return res.json({
      status: 'ok',
      sources: [
        { id: 'bbc-news', name: 'BBC News', category: 'general', country: 'gb' },
        { id: 'reuters', name: 'Reuters', category: 'general', country: 'us' },
        { id: 'techcrunch', name: 'TechCrunch', category: 'technology', country: 'us' },
        { id: 'the-verge', name: 'The Verge', category: 'technology', country: 'us' },
        { id: 'espn', name: 'ESPN', category: 'sports', country: 'us' },
        { id: 'bloomberg', name: 'Bloomberg', category: 'business', country: 'us' },
        { id: 'national-geographic', name: 'Nat Geo', category: 'science', country: 'us' },
        { id: 'the-guardian-au', name: 'The Guardian', category: 'general', country: 'au' },
        { id: 'ap', name: 'AP News', category: 'general', country: 'us' }
      ],
      usingFallback: true
    });
  }

  try {
    const { data, fromCache } = await fetchCached(cacheKey, async () => {
      const params = { apiKey: API_KEY, language: 'en' };
      if (category) params.category = category;
      const resp = await axios.get(`${NEWS_API_BASE}/top-headlines/sources`, { params, timeout: 8000 });
      return resp.data.sources || [];
    });

    res.json({ status: 'ok', sources: data, fromCache });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/news/cache-stats ───────────────────────────────
router.get('/cache-stats', (req, res) => {
  res.json({ keys: cache.keys(), stats: cache.getStats() });
});

module.exports = router;
/* ═══════════════════════════════════════
   VOICESHOP — VOICE ENGINE
   Auto-starts listening on page load.
   ═══════════════════════════════════════ */

var recognition   = null;
var isListening   = false;
var convHistory   = [];
var cmdsOpen      = false;
var autoRestart   = true;  // keep mic alive

const COLOR_MAP = {
  'Black':'#1a1a1a','White':'#f5f5f5','Blue':'#2563eb','Red':'#dc2626',
  'Dark Blue':'#1e3a8a','Brown':'#92400e','Tan':'#d97706','Beige':'#d4a574',
  'Navy':'#1e3a8a','Grey':'#6b7280','Khaki':'#c8b06a','Silver':'#9ca3af',
  'Gold':'#f59e0b','Rose Gold':'#f43f5e','Coral':'#f97316','Olive':'#65a30d',
  'Green':'#16a34a','Pink':'#ec4899','Nude':'#d4a574','Blush':'#ffb3ba',
  'Chocolate':'#3d1f0d','Vanilla':'#f3e5ab','Zero':'#e0e0e0','Regular':'#e8a020',
  'Clear':'rgba(200,200,200,0.3)','Multicolor':'linear-gradient(135deg,red,blue,green)',
};

// User prefs (session)
var userPrefs = JSON.parse(sessionStorage.getItem('vs_prefs') || '{"colors":[],"categories":[],"budget":null}');
function savePrefs() { sessionStorage.setItem('vs_prefs', JSON.stringify(userPrefs)); }
function updatePrefs(obj) {
  if (obj.category && !userPrefs.categories.includes(obj.category)) userPrefs.categories.push(obj.category);
  if (obj.color    && !userPrefs.colors.includes(obj.color))        userPrefs.colors.push(obj.color);
  if (obj.budget)  userPrefs.budget = obj.budget;
  savePrefs();
}

// ── AUTO START ────────────────────────────────────────────────────────────────
function autoStartListening() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return; // browser doesn't support
  setTimeout(() => startListening(), 800);
}

// ── START / STOP ──────────────────────────────────────────────────────────────
function startListening() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || isListening) return;

  recognition = new SR();
  recognition.lang             = 'en-IN';
  recognition.continuous       = false;
  recognition.interimResults   = true;
  recognition.maxAlternatives  = 1;

  recognition.onstart = () => {
    isListening = true;
    setVoiceState('listening');
    setStatus('Listening…');
    setTxt('');
    setResp('');
    document.getElementById('hero-orb')?.classList.add('listening');
    // sync sidebar dot
    const dot = document.getElementById('sv-dot');
    if (dot) { dot.style.background = '#4ade80'; dot.style.boxShadow = '0 0 8px #4ade80'; }
  };

  recognition.onresult = (e) => {
    const transcript = Array.from(e.results).map(r => r[0].transcript).join('');
    setTxt(transcript);
    if (e.results[e.results.length - 1].isFinal) {
      stopListening();
      processVoice(transcript);
    }
  };

  recognition.onerror = (e) => {
    if (e.error === 'no-speech') {
      // silently restart
      stopListening(false);
      if (autoRestart) setTimeout(() => startListening(), 400);
    } else {
      stopListening();
    }
  };

  recognition.onend = () => {
    stopListening(false);
    // auto-restart after a short pause (continuous listening)
    if (autoRestart) setTimeout(() => startListening(), 600);
  };

  try { recognition.start(); } catch(e) { isListening = false; }
}

function stopListening(resetAuto = true) {
  isListening = false;
  try { recognition?.stop(); } catch(e) {}
  setVoiceState('idle');
  setStatus('Listening for your command…');
  document.getElementById('hero-orb')?.classList.remove('listening');
  const dot = document.getElementById('sv-dot');
  if (dot) { dot.style.background = 'var(--accent)'; dot.style.boxShadow = ''; }
}

function toggleListening() {
  if (isListening) {
    autoRestart = false;
    stopListening();
    setTimeout(() => { autoRestart = true; }, 3000);
  } else {
    autoRestart = true;
    startListening();
  }
}

function sim(text) {
  stopListening(false);
  autoRestart = false;
  setTxt(text);
  setStatus('Processing…');
  processVoice(text);
  setTimeout(() => { autoRestart = true; startListening(); }, 2500);
}

// ── STATE HELPERS ─────────────────────────────────────────────────────────────
function setVoiceState(state) {
  const btn  = document.getElementById('vbtn');
  const icon = document.getElementById('vbtn-icon');
  if (!btn) return;
  btn.classList.remove('listening','processing');
  if (state === 'listening')  { btn.classList.add('listening');  if (icon) icon.textContent = '🔴'; }
  if (state === 'processing') { btn.classList.add('processing'); if (icon) icon.textContent = '⚡'; }
  if (state === 'idle')       {                                   if (icon) icon.textContent = '🎤'; }
}
function setStatus(t) { const e = document.getElementById('vstatus'); if (e) e.textContent = t; }
function setTxt(t)    { const e = document.getElementById('vtxt');    if (e) e.textContent = t; }
function setResp(t)   {
  const e = document.getElementById('vresp');
  if (!e) return;
  e.textContent = t;
  e.classList.toggle('show', !!t);
}

// ── NLP PROCESSING ────────────────────────────────────────────────────────────
async function processVoice(text) {
  setVoiceState('processing');
  setStatus('Thinking…');

  // Admin page override
  if (window._adminVoiceOverride && window._adminVoiceOverride(text, text)) {
    const fb = getAdminFallbackResponse(text);
    setResp(fb); speak(fb);
    setVoiceState('idle'); setStatus('Listening for your command…');
    return;
  }

  const page = window.location.pathname.split('/').pop() || 'index.html';

  const systemPrompt = `You are the voice assistant for VoiceShop, a hands-free accessible e-commerce app.
Parse the user's voice input and return ONLY valid JSON (no markdown, no extra text).

Current page: ${page}
User preferences: colors=[${userPrefs.colors.join(',')}], categories=[${userPrefs.categories.join(',')}]

Available intents: browse_category | open_product | add_to_cart | view_cart | checkout | recommend | search | go_home | go_back | conversation | greet | admin_orders | admin_dashboard | admin_products

Return this exact JSON structure:
{
  "intent": string,
  "intent_type": "command"|"question"|"conversation",
  "category": null or one of [clothing,electronics,beverages,grocery,footwear,accessories],
  "product_hint": null or string,
  "color": null or string,
  "max_price": null or number,
  "search_query": null or string,
  "order_id": null or string,
  "order_status": null or string,
  "response": "short friendly spoken response 1 sentence",
  "show_cart": false or true,
  "pref_color": null or string,
  "pref_budget": null or number
}`;

  convHistory.push({ role: 'user', content: text });
  if (convHistory.length > 12) convHistory = convHistory.slice(-12);

  let parsed;
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 500,
        system: systemPrompt,
        messages: convHistory.slice(-6)
      })
    });
    const data = await res.json();
    const raw  = data.content?.map(b => b.text || '').join('') || '';
    try { parsed = JSON.parse(raw.replace(/```json|```/g,'').trim()); }
    catch(e) { parsed = fallback(text); }
    convHistory.push({ role: 'assistant', content: raw });
  } catch(e) {
    parsed = fallback(text);
  }

  // Update prefs from parsed
  if (parsed.pref_color)  updatePrefs({ color: parsed.pref_color });
  if (parsed.pref_budget) updatePrefs({ budget: parsed.pref_budget });
  if (parsed.category)    updatePrefs({ category: parsed.category });

  setResp(parsed.response || '');
  speak(parsed.response || '');
  executeCmd(parsed, text);

  setVoiceState('idle');
  setStatus('Listening for your command…');
}

// ── RULE-BASED FALLBACK ────────────────────────────────────────────────────────
function fallback(text) {
  const t = text.toLowerCase();
  let intent = 'conversation', category = null, show_cart = false;
  let product_hint = null, color = null, max_price = null, search_query = null;

  if (t.match(/\b(cart|basket)\b/)) {
    show_cart = true;
    intent = t.match(/\b(add|put)\b/) ? 'add_to_cart' : 'view_cart';
  } else if (t.match(/\b(home|homepage|main)\b/))              intent = 'go_home';
  else if (t.match(/\b(back|previous|return)\b/))              intent = 'go_back';
  else if (t.match(/\b(checkout|pay|order|purchase|buy)\b/))   intent = 'checkout';
  else if (t.match(/\b(recommend|suggest|surprise|like)\b/))   intent = 'recommend';
  else if (t.match(/\b(hello|hi|hey|help|what can)\b/))        intent = 'greet';
  else if (t.match(/\b(show|find|search|look|browse|want|need|open)\b/)) {
    intent = 'search';
    if      (t.match(/\b(cloth|shirt|dress|jacket|pant|top|tee|hoodie|polo)\b/)) { intent='browse_category'; category='clothing'; }
    else if (t.match(/\b(electr|phone|gadget|earbud|speaker|watch|laptop|hub)\b/)){ intent='browse_category'; category='electronics'; }
    else if (t.match(/\b(drink|juice|tea|coffee|water|protein|beverage)\b/))     { intent='browse_category'; category='beverages'; }
    else if (t.match(/\b(grocery|food|rice|oil|honey|bread|nut|pasta)\b/))       { intent='browse_category'; category='grocery'; }
    else if (t.match(/\b(shoe|sneaker|boot|sandal|slipper|loafer|heel)\b/))      { intent='browse_category'; category='footwear'; }
    else if (t.match(/\b(accessory|bag|wallet|sunglass|belt|scarf|strap)\b/))    { intent='browse_category'; category='accessories'; }
  } else if (t.match(/\b(dashboard|overview)\b/))  intent = 'admin_dashboard';
  else if (t.match(/\b(order)s?\b/) && t.match(/\b(show|list|view)\b/)) intent = 'admin_orders';
  else if (t.match(/\b(product)s?\b/) && t.match(/\b(show|list|manage)\b/)) intent = 'admin_products';

  // Color
  ['black','white','blue','red','brown','grey','navy','green','pink','gold','silver','khaki','olive','beige','coral','tan'].forEach(c => {
    if (t.includes(c)) color = c;
  });

  // Price
  const pm = t.match(/(?:under|below|less than|within|upto|up to)\s*(?:rs\.?|inr|₹)?\s*(\d+)/i);
  if (pm) max_price = parseInt(pm[1]);

  const responses = {
    browse_category:'Opening ' + (category||'products') + '!',
    view_cart:'Here is your cart!', add_to_cart:'Adding to cart!',
    go_home:'Going home!', go_back:'Going back!', checkout:"Let's checkout!",
    recommend:'Finding personalized picks!', search:'Searching for you!',
    greet:'Hi! Say things like "show me electronics", "add to cart", or "recommend something".',
    conversation:'I\'m your VoiceShop assistant. Try: "show me black shirts under 500".',
    admin_dashboard:'Opening dashboard!', admin_orders:'Showing orders!', admin_products:'Showing products!',
  };

  return { intent, intent_type:'command', category, product_hint, color, max_price, search_query,
           order_id:null, order_status:null, show_cart,
           response: responses[intent]||'Got it!', pref_color:color, pref_budget:max_price };
}

function getAdminFallbackResponse(text) {
  const t = text.toLowerCase();
  if (t.match(/order/))    return 'Updating order status.';
  if (t.match(/dashboard/)) return 'Opening dashboard.';
  if (t.match(/product/))   return 'Opening products.';
  return 'Command received.';
}

// ── EXECUTE COMMAND ────────────────────────────────────────────────────────────
function executeCmd(cmd, originalText) {
  const { intent, category, product_hint, color, max_price, search_query, show_cart, order_id, order_status } = cmd;
  const page = window.location.pathname.split('/').pop() || 'index.html';
  const isPages = window.location.pathname.includes('/pages/');
  const root  = isPages ? '../' : '';
  const pagePath = (file) => isPages ? file : 'pages/' + file;

  if (show_cart || intent === 'view_cart') { openCart(); return; }

  switch(intent) {
    case 'go_home':
      navigate(root + 'index.html'); break;

    case 'go_back':
      if (page==='product.html')  navigate('products.html');
      else if (page==='checkout.html') navigate('products.html');
      else navigate(root + 'index.html');
      break;

    case 'browse_category':
      navigate(pagePath('products.html') + (category ? '?cat='+category : ''));
      break;

    case 'search': {
      const q = new URLSearchParams();
      if (category)    q.set('cat', category);
      if (color)       q.set('color', color);
      if (max_price)   q.set('max', max_price);
      if (search_query)q.set('q', search_query);
      if (page === 'products.html' && window.loadProducts) {
        const extra = {};
        if (color)       extra.color = color;
        if (max_price)   extra.max   = max_price;
        if (search_query)extra.q     = search_query;
        window.loadProducts(category || '', extra);
      } else {
        navigate(pagePath('products.html') + '?' + q.toString());
      }
      break;
    }

    case 'open_product': {
      const hint = (product_hint || originalText).toLowerCase();
      API.getProducts().then(prods => {
        const match = prods.find(p =>
          p.name.toLowerCase().includes(hint) ||
          (p.tags||[]).some(t => hint.includes(t) || t.includes(hint.split(' ')[0]))
        );
        if (match) navigate(pagePath('product.html') + '?id=' + match.id);
        else showNotif('⚠️ Product not found. Try being more specific.','error');
      });
      break;
    }

    case 'add_to_cart': {
      const hint = (product_hint || originalText).toLowerCase();
      API.getProducts().then(prods => {
        const match = prods.find(p =>
          p.name.toLowerCase().includes(hint) ||
          (p.tags||[]).some(t => hint.includes(t))
        );
        if (match) {
          const v = match.variants?.[0] || {};
          addToCart({ id:match.id, name:match.name, emoji:match.emoji, catSlug:match.catSlug,
                      price:v.price||0, selectedSize:v.size||null, selectedColor:v.color||null, qty:1 });
        } else {
          showNotif('⚠️ Open a product page first, then say "add to cart"','error');
          speak('Please open a product first, then say add to cart.');
        }
      });
      break;
    }

    case 'checkout':
      goCheckout(); break;

    case 'recommend':
      navigate(pagePath('products.html') + '?recommend=1'); break;

    case 'admin_orders':
      if (page === 'admin.html' && window.renderOrders) { window.renderOrders(); }
      else navigate(pagePath('admin.html'));
      break;

    case 'admin_dashboard':
      if (page === 'admin.html' && window.renderDashboard) { window.renderDashboard(); }
      else navigate(pagePath('admin.html'));
      break;

    case 'admin_products':
      if (page === 'admin.html' && window.renderProducts) { window.renderProducts(); }
      else navigate(pagePath('admin.html'));
      break;

    case 'greet':
    case 'conversation':
      // response already spoken
      break;
  }
}

// ── TTS ────────────────────────────────────────────────────────────────────────
function speak(text) {
  if (!text || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utt  = new SpeechSynthesisUtterance(text);
  utt.rate   = 1.05;
  utt.pitch  = 1;
  utt.lang   = 'en-IN';
  const voices = window.speechSynthesis.getVoices();
  const v = voices.find(v => v.lang === 'en-IN') ||
            voices.find(v => v.lang.startsWith('en-IN')) ||
            voices.find(v => v.name.toLowerCase().includes('india')) ||
            voices.find(v => v.lang.startsWith('en')) || voices[0];
  if (v) utt.voice = v;
  window.speechSynthesis.speak(utt);
}

// ── QUICK COMMANDS TOGGLE ─────────────────────────────────────────────────────
function toggleCmds() {
  cmdsOpen = !cmdsOpen;
  document.getElementById('vcmds')?.classList.toggle('show', cmdsOpen);
  const btn = document.getElementById('vcmds-btn');
  if (btn) btn.textContent = cmdsOpen ? '✕' : '💬';
}

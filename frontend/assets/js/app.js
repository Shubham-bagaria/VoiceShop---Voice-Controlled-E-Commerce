/* ═══════════════════════════════════════
   VOICESHOP — APP UTILITIES
   ═══════════════════════════════════════ */

function navigate(url) { window.location.href = url; }

var _notifTimer = null;
function showNotif(msg, type) {
  const el = document.getElementById('notif');
  if (!el) return;
  el.textContent = msg;
  el.className = 'notif show ' + (type||'');
  clearTimeout(_notifTimer);
  _notifTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

document.addEventListener('DOMContentLoaded', () => {
  // Preload voices
  if (window.speechSynthesis) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
  }

  // Cart badge
  updateCartUI();

  // ── AUTO-START VOICE ──────────────────────────────────────────────────────
  // Page loads → mic auto-starts → system speaks a welcome → keeps listening
  const page = window.location.pathname.split('/').pop() || 'index.html';

  if (page === 'index.html' || page === '') {
    setTimeout(() => {
      speak('Welcome to VoiceShop! I am listening. You can say things like: show me electronics, black shirts under 500, or what do you recommend.');
      setTimeout(() => autoStartListening(), 3500);
    }, 600);

  } else if (page === 'products.html') {
    setTimeout(() => {
      speak('Products page. Say a category name, describe what you want, or say add the first product to cart.');
      setTimeout(() => autoStartListening(), 2800);
    }, 400);

  } else if (page === 'product.html') {
    setTimeout(() => {
      speak('Product detail page. Say add to cart, recommend something, or go back to products.');
      setTimeout(() => autoStartListening(), 2800);
    }, 400);

  } else if (page === 'checkout.html') {
    setTimeout(() => {
      speak('Checkout page. Fill in your details and say place my order, or I can help you navigate.');
      setTimeout(() => autoStartListening(), 3000);
    }, 400);

  } else if (page === 'admin.html') {
    setTimeout(() => {
      speak('Admin panel. You can say: show all orders, mark order as shipped, show dashboard, or add new product.');
      setTimeout(() => autoStartListening(), 3500);
    }, 400);
  } else {
    setTimeout(() => autoStartListening(), 1000);
  }

  // Handle recommend param
  if (page === 'products.html') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('recommend') === '1' && window.loadProducts) {
      setTimeout(() => {
        API.getProducts().then(all => {
          // Sort by prefs score
          const scored = all.map(p => {
            let s = 0;
            if (userPrefs.categories.includes(p.catSlug)) s += 3;
            (p.tags||[]).forEach(t => { if (userPrefs.colors.includes(t)) s += 1; });
            if (userPrefs.budget && Math.min(...(p.variants||[]).map(v=>v.price)) <= userPrefs.budget) s += 1;
            return { ...p, _score: s };
          }).sort((a,b) => b._score - a._score);
          window.loadProducts('');
          setTimeout(() => {
            // re-render with scored order
            if (typeof renderProducts === 'function') renderProducts(scored.slice(0,12));
          }, 300);
        });
      }, 200);
    }
  }
});

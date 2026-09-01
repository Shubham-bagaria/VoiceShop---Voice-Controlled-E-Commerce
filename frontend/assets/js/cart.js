/* ═══════════════════════════════════════
   VOICESHOP — CART
   ═══════════════════════════════════════ */

function getCart()       { return JSON.parse(localStorage.getItem('vs_cart') || '[]'); }
function saveCart(c)     { localStorage.setItem('vs_cart', JSON.stringify(c)); }
function clearCart()     { localStorage.removeItem('vs_cart'); }

function addToCart(item) {
  const cart = getCart();
  const key  = item.id + '_' + (item.selectedSize||'') + '_' + (item.selectedColor||'');
  const ex   = cart.find(c => c._key === key);
  if (ex) ex.qty = Math.min(ex.qty + (item.qty||1), 10);
  else    cart.push({ ...item, _key: key, qty: item.qty||1 });
  saveCart(cart);
  updateCartUI();
  showNotif('✅ ' + item.name + ' added!', 'success');
  speak(item.name + ' added to your cart.');
  updatePrefs({ category: item.catSlug });
}

function removeFromCart(key) {
  saveCart(getCart().filter(c => c._key !== key));
  updateCartUI();
  renderCartDrawer();
}

function updateCartUI() {
  const total = getCart().reduce((s,c) => s + c.qty, 0);
  const el = document.getElementById('cart-count');
  if (el) el.textContent = total;
  renderCartDrawer();
}

function renderCartDrawer() {
  const cart   = getCart();
  const body   = document.getElementById('cart-body');
  const footer = document.getElementById('cart-ftr');
  const totEl  = document.getElementById('cart-total');
  if (!body) return;

  if (!cart.length) {
    body.innerHTML = '<div class="empty-cart"><span>🛒</span><p>Your cart is empty</p><small>Say "add to cart" to add items</small></div>';
    if (footer) footer.style.display = 'none';
    return;
  }

  body.innerHTML = cart.map(c => `
    <div class="cart-item">
      <div class="ci-emoji">${c.emoji}</div>
      <div class="ci-info">
        <div class="ci-name">${c.name} <span style="color:var(--text3)">×${c.qty}</span></div>
        <div class="ci-meta">${[c.selectedSize,c.selectedColor].filter(Boolean).join(' · ')||'Default'}</div>
        <div class="ci-price">₹${(c.price*c.qty).toLocaleString()}</div>
      </div>
      <button class="ci-remove" onclick="removeFromCart('${c._key}')">✕</button>
    </div>
  `).join('');

  const total = cart.reduce((s,c) => s + c.price * c.qty, 0);
  if (totEl)  totEl.textContent  = '₹' + total.toLocaleString();
  if (footer) footer.style.display = 'block';
}

function openCart()  { renderCartDrawer(); document.getElementById('cart-overlay')?.classList.add('open'); document.getElementById('cart-drawer')?.classList.add('open'); }
function closeCart() { document.getElementById('cart-overlay')?.classList.remove('open'); document.getElementById('cart-drawer')?.classList.remove('open'); }

function goCheckout() {
  closeCart();
  if (!getCart().length) { showNotif('⚠️ Cart is empty!','error'); speak('Your cart is empty. Please add items first.'); return; }
  const checkoutPath = window.location.pathname.includes('/pages/') ? 'checkout.html' : 'pages/checkout.html';
  navigate(checkoutPath);
}

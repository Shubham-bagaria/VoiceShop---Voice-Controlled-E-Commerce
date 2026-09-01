/* ═══════════════════════════════════════
   VOICESHOP — API CLIENT
   ═══════════════════════════════════════ */

const API_BASE = 'http://localhost:3001/api';

const API = {
  async req(method, path, body) {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(API_BASE + path, opts);
    if (!res.ok) throw new Error('API error ' + res.status);
    return res.json();
  },

  getCategories:  ()     => API.req('GET',    '/categories'),
  createCategory: (data) => API.req('POST',   '/categories', data),
  deleteCategory: (id)   => API.req('DELETE', '/categories/' + id),

  getProducts:    (q)    => API.req('GET',    '/products' + (q ? '?' + new URLSearchParams(q) : '')),
  getProduct:     (id)   => API.req('GET',    '/products/' + id),
  createProduct:  (data) => API.req('POST',   '/products', data),
  updateProduct:  (id, d)=> API.req('PUT',    '/products/' + id, d),
  deleteProduct:  (id)   => API.req('DELETE', '/products/' + id),

  getOrders:      ()     => API.req('GET',    '/orders'),
  createOrder:    (data) => API.req('POST',   '/orders', data),
  updateOrder:    (id, d)=> API.req('PATCH',  '/orders/' + id, d),
  deleteOrder:    (id)   => API.req('DELETE', '/orders/' + id),

  getStats:       ()     => API.req('GET',    '/stats'),
};

# 🎙 VoiceShop v2 — Voice-Controlled E-Commerce

A fully accessible, hands-free e-commerce platform with Node.js backend,
MongoDB database, and AI-powered voice control.

---

## 🚀 Quick Start

### 1. Install dependencies
```bash
cd backend
npm install
```

### 2. Start MongoDB
Use a local MongoDB server, or set `MONGODB_URI` to your MongoDB Atlas connection string.

Defaults:
```bash
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB=voiceshop
```

### 3. Start the server
```bash
npm start
```

### 4. Open in browser
```
http://localhost:3001
```

That's it! MongoDB seeds automatically from `backend/db/categories.json` and `backend/db/products.json` when the collections are empty.

---

## 📁 Project Structure

```
vs2/
├── backend/
│   ├── server.js          ← Express REST API (port 3001)
│   ├── package.json
│   └── db/                ← Seed data imported into MongoDB
│       ├── categories.json
│       ├── products.json
│       └── orders.json
│
└── frontend/
    ├── index.html          ← Homepage
    ├── assets/
    │   ├── css/main.css
    │   └── js/
    │       ├── api.js      ← Backend API calls
    │       ├── cart.js     ← Cart management
    │       ├── voice.js    ← Voice engine + NLP
    │       └── app.js      ← Utilities + auto-start
    └── pages/
        ├── products.html   ← Product listing
        ├── product.html    ← Product detail
        ├── checkout.html   ← Checkout
        └── admin.html      ← Admin panel
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/categories | All categories |
| POST | /api/categories | Add category |
| DELETE | /api/categories/:id | Delete category |
| GET | /api/products | All products (supports ?cat, ?q, ?color, ?max) |
| GET | /api/products/:id | Single product |
| POST | /api/products | Add product |
| PUT | /api/products/:id | Update product |
| DELETE | /api/products/:id | Delete product |
| GET | /api/orders | All orders |
| POST | /api/orders | Create order |
| PATCH | /api/orders/:id | Update order status |
| DELETE | /api/orders/:id | Delete order |
| GET | /api/stats | Dashboard statistics |

---

## 🎤 Voice Commands

| Say | Action |
|-----|--------|
| "Show me electronics" | Browse Electronics |
| "Black shirts under 500" | Search with filters |
| "Add the first product to cart" | Add to cart |
| "What do you recommend" | Get recommendations |
| "Open my cart" | View cart |
| "Proceed to checkout" | Go to checkout |
| "Place my order" | Submit order |
| "Go home" | Back to homepage |
| "Mark order ORD-123456 as shipped" | Admin: update order |
| "Show pending orders" | Admin: filter orders |
| "Show dashboard" | Admin: dashboard |

---

## ⚙️ Voice Notes

- Mic **auto-starts** on every page load — no need to click
- System **speaks** a welcome message on each page
- Uses **Claude Sonnet** for NLP (requires API key in voice.js)
- Falls back to **rule-based NLP** if API is unavailable
- Works best in **Chrome** or **Edge**

---

## 🗄️ Database

Data is stored in MongoDB:
- Configure with `MONGODB_URI` and `MONGODB_DB`
- Defaults to local `mongodb://127.0.0.1:27017`, database `voiceshop`
- Seeded with 48 products and 6 categories from `backend/db/` on first run
- Admin panel has full CRUD access via REST API

---

## 📦 Tech Stack

- **Backend:** Node.js, Express, CORS
- **Database:** MongoDB
- **Frontend:** Vanilla JS, HTML5, CSS3
- **Voice:** Web Speech API (STT + TTS)
- **NLP:** Claude Sonnet API + rule-based fallback
- **Fonts:** Cormorant Garamond, DM Sans, DM Mono

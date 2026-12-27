# JeyMart

Full-stack mobile e-commerce application built with **Expo (React Native + TypeScript)** and a lightweight **PHP 8.2 REST API** backed by **SQLite**.

## Features

- **Product Catalog & Discovery**: Featured products, promo discounts, category filtering, and keyword search.
- **Radial QuickMenu**: Long-press and drag gesture on product cards (`Gesture.Exclusive` + Reanimated UI-thread worklets + haptic feedback) for quick Add to Cart, Favorite toggle, Share, and Detail view.
- **Cart & Live Badge Sync**: Persistent server-side cart with quantity stepper, item removal, and real-time `CartFab` badge updates across tabs.
- **Checkout & Order Tracking**: Multi-address management, atomic order creation (`address_snapshot`, stock deduction, WIB order numbering), and order completion confirmation.
- **Authentication**: Bearer token sessions (7-day TTL), rate-limited login, and security-question password reset.

## Tech Stack

- **Mobile / Web**: Expo SDK 58, React Native 0.88, React 19, TypeScript, `expo-router`, `react-native-gesture-handler`, `react-native-reanimated`
- **Backend**: PHP 8.2 native REST API (`PDO` SQLite, Bearer token auth, CORS & security headers)
- **Database**: SQLite (`backend-php/data/ecommerce.sqlite`) with automatic schema initialization & seeding

## Project Structure

```text
JeyMart/
├── backend-php/          # PHP 8.2 REST API + SQLite schema & E2E tests
│   ├── config/           # database.php (schema v3 & seed data)
│   ├── data/             # SQLite database directory (.htaccess protected)
│   ├── lib/              # auth.php, response.php
│   ├── index.php         # API router
│   └── test_api.php      # End-to-end API test suite
├── docs/                 # Project architecture & handoff notes
│   └── PROJECT-SUMMARY.md
└── ecommerce/            # Expo / React Native frontend
    ├── app/              # File-based routes (tabs, product, cart, checkout, orders, auth)
    ├── assets/           # Local product & banner assets
    ├── components/       # ProductCard, CartFab, Banner, SearchBar, AppAlert, etc.
    ├── lib/              # Formatting, session storage, image map
    ├── providers/        # AuthProvider, QuickMenuProvider
    └── services/         # Typed REST API client & cart event bus
```

## Getting Started

### Prerequisites

- **PHP >= 8.2** with `pdo_sqlite` extension enabled
- **Node.js >= 22** and **npm**

### 1. Start the PHP Backend

```bash
cd backend-php
php -S 0.0.0.0:8000 index.php
```

The SQLite database (`backend-php/data/ecommerce.sqlite`) is created and seeded automatically on the first request.

### 2. Start the Expo Frontend

```bash
cd ecommerce
npm install
```

- **Web**:
  ```bash
  npx expo start --web
  ```
- **Mobile (Expo Go)** — set `EXPO_PUBLIC_API_URL` to your machine's LAN IPv4 address:
  ```powershell
  $env:EXPO_PUBLIC_API_URL="http://192.168.1.15:8000"
  npx expo start
  ```

### Demo Account

- **Email**: `jey@demo`
- **Password**: `demo123`
- **Security Answer**: `kucing`

## Verification

- **Frontend TypeScript**:
  ```bash
  cd ecommerce
  npx tsc --noEmit
  ```
- **Backend Syntax & E2E Tests** (with PHP server running):
  ```bash
  cd backend-php
  php -l index.php
  php test_api.php
  ```

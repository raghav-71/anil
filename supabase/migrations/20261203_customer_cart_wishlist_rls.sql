-- ======================================================================================
-- MIGRATION: 20261203_customer_cart_wishlist_rls.sql
-- CUSTOMER ACCOUNT DATA ISOLATION: CART, WISHLIST & STRICT RLS POLICIES
-- Non-destructive migration. Preserves all existing products, photos, orders & profiles.
-- ======================================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- --------------------------------------------------------------------------------------
-- 1. CUSTOMER-OWNED CART & WISHLIST TABLES
-- --------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS customer_carts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cart_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cart_id UUID NOT NULL REFERENCES customer_carts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id VARCHAR(100) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id VARCHAR(100) NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity INT NOT NULL CHECK (quantity > 0 AND quantity <= 20),
  saved_for_later BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, variant_id, saved_for_later)
);

CREATE TABLE IF NOT EXISTS wishlists (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id VARCHAR(100) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_customer_carts_user ON customer_carts(user_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_user ON cart_items(user_id, saved_for_later);
CREATE INDEX IF NOT EXISTS idx_wishlists_user ON wishlists(user_id);

-- --------------------------------------------------------------------------------------
-- 2. ENABLE RLS & ENFORCE STRICT AUTH.UID() OWNERSHIP ON ALL CUSTOMER TABLES
-- --------------------------------------------------------------------------------------

ALTER TABLE customer_carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

-- customer_carts: strictly own rows
DROP POLICY IF EXISTS "customer_carts_own_select" ON customer_carts;
CREATE POLICY "customer_carts_own_select" ON customer_carts
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "customer_carts_own_insert" ON customer_carts;
CREATE POLICY "customer_carts_own_insert" ON customer_carts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "customer_carts_own_update" ON customer_carts;
CREATE POLICY "customer_carts_own_update" ON customer_carts
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "customer_carts_own_delete" ON customer_carts;
CREATE POLICY "customer_carts_own_delete" ON customer_carts
  FOR DELETE USING (auth.uid() = user_id);

-- cart_items: strictly own rows (cannot reassign user_id)
DROP POLICY IF EXISTS "cart_items_own_select" ON cart_items;
CREATE POLICY "cart_items_own_select" ON cart_items
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "cart_items_own_insert" ON cart_items;
CREATE POLICY "cart_items_own_insert" ON cart_items
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "cart_items_own_update" ON cart_items;
CREATE POLICY "cart_items_own_update" ON cart_items
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "cart_items_own_delete" ON cart_items;
CREATE POLICY "cart_items_own_delete" ON cart_items
  FOR DELETE USING (auth.uid() = user_id);

-- wishlists: strictly own rows
DROP POLICY IF EXISTS "wishlists_own_select" ON wishlists;
CREATE POLICY "wishlists_own_select" ON wishlists
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "wishlists_own_insert" ON wishlists;
CREATE POLICY "wishlists_own_insert" ON wishlists
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "wishlists_own_delete" ON wishlists;
CREATE POLICY "wishlists_own_delete" ON wishlists
  FOR DELETE USING (auth.uid() = user_id);

-- addresses: strictly own rows (preserve historical rows)
DROP POLICY IF EXISTS "addresses_own_select" ON addresses;
CREATE POLICY "addresses_own_select" ON addresses
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "addresses_own_insert" ON addresses;
CREATE POLICY "addresses_own_insert" ON addresses
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "addresses_own_update" ON addresses;
CREATE POLICY "addresses_own_update" ON addresses
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "addresses_own_delete" ON addresses;
CREATE POLICY "addresses_own_delete" ON addresses
  FOR DELETE USING (auth.uid() = user_id);

-- profiles: customer can read/update only own profile and CANNOT change role_id
DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
CREATE POLICY "Users can read own profile" ON profiles
  FOR SELECT USING (auth.uid() = auth_user_id);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = auth_user_id)
  WITH CHECK (
    auth.uid() = auth_user_id
    AND role_id = (SELECT p.role_id FROM profiles p WHERE p.auth_user_id = auth.uid() LIMIT 1)
  );

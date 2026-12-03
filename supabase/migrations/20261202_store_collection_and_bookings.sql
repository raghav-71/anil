-- ======================================================================================
-- MIGRATION: 20261202_store_collection_and_bookings.sql
-- ANIL COMMUNICATION & ZEROX — IN-STORE BOOKING & COLLECTION PLATFORM
-- Non-destructive additive migration preserving all existing products, images, and orders.
-- ======================================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- --------------------------------------------------------------------------------------
-- 1. EXTEND EXISTING TABLES (NON-DESTRUCTIVE)
-- --------------------------------------------------------------------------------------

-- 1.1 Allow NULL shipping_address for new In-Store Collection bookings (preserve legacy rows)
ALTER TABLE IF EXISTS orders
  ALTER COLUMN shipping_address DROP NOT NULL;

ALTER TABLE IF EXISTS orders
  ADD COLUMN IF NOT EXISTS booking_type VARCHAR(30) DEFAULT 'store_collection',
  ADD COLUMN IF NOT EXISTS payment_option VARCHAR(30) DEFAULT 'legacy',
  ADD COLUMN IF NOT EXISTS booking_status VARCHAR(40) DEFAULT 'Reserved',
  ADD COLUMN IF NOT EXISTS payment_state VARCHAR(30) DEFAULT 'Unpaid',
  ADD COLUMN IF NOT EXISTS amount_paid NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS balance_due NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reserved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reservation_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS collected_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS collected_by VARCHAR(150),
  ADD COLUMN IF NOT EXISTS collection_payment_method VARCHAR(50),
  ADD COLUMN IF NOT EXISTS collection_notes TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_order_id VARCHAR(100),
  ADD COLUMN IF NOT EXISTS razorpay_payment_id VARCHAR(100),
  ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(150),
  ADD COLUMN IF NOT EXISTS booking_qr_token VARCHAR(120);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_idempotency_key_unique'
  ) THEN
    ALTER TABLE orders ADD CONSTRAINT orders_idempotency_key_unique UNIQUE (idempotency_key);
  END IF;
END $$;

-- Backfill booking_status & payment_state for historical orders without deleting/resetting them
UPDATE orders
SET
  booking_type = COALESCE(booking_type, 'legacy_order'),
  payment_option = COALESCE(NULLIF(payment_option, ''), 'legacy'),
  booking_status = CASE
    WHEN status = 'delivered' THEN 'Collected'
    WHEN status = 'cancelled' THEN 'Cancelled'
    WHEN status = 'returned' THEN 'Refunded'
    ELSE 'Reserved'
  END,
  payment_state = CASE
    WHEN payment_status = 'paid' THEN 'Fully Paid'
    WHEN payment_status = 'refunded' THEN 'Refunded'
    WHEN payment_status = 'failed' THEN 'Payment Failed'
    ELSE 'Unpaid'
  END,
  amount_paid = CASE WHEN payment_status = 'paid' THEN grand_total ELSE 0 END,
  balance_due = CASE WHEN payment_status = 'paid' THEN 0 ELSE grand_total END
WHERE payment_option = 'legacy' OR booking_status IS NULL;

-- 1.2 Product variants: reservation tracking & non-negative stock constraint
ALTER TABLE IF EXISTS product_variants
  ADD COLUMN IF NOT EXISTS reserved_quantity INT NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_stock_non_negative'
  ) THEN
    ALTER TABLE product_variants ADD CONSTRAINT product_variants_stock_non_negative CHECK (stock_quantity >= 0);
  END IF;
END $$;

-- 1.3 Shop settings: reservation expiry, advance %, collection address, owner Gmail & WhatsApp
ALTER TABLE IF EXISTS shop_settings
  ADD COLUMN IF NOT EXISTS reservation_expiry_hours INT NOT NULL DEFAULT 48,
  ADD COLUMN IF NOT EXISTS advance_percentage NUMERIC(5, 2) NOT NULL DEFAULT 10.00,
  ADD COLUMN IF NOT EXISTS expiry_reminder_hours_before INT NOT NULL DEFAULT 6,
  ADD COLUMN IF NOT EXISTS collection_address TEXT DEFAULT 'Anil Communication & Zerox, Bagalkot Main Road, Pant Nagar, Near Canara Bank, PIN 591103, Karnataka, India.';

UPDATE shop_settings
SET
  owner_notification_email = COALESCE(NULLIF(owner_notification_email, ''), 'anilsdayappanavar001@gmail.com'),
  owner_whatsapp_number = COALESCE(NULLIF(owner_whatsapp_number, ''), '919380124254'),
  collection_address = COALESCE(NULLIF(collection_address, ''), 'Anil Communication & Zerox, Bagalkot Main Road, Pant Nagar, Near Canara Bank, PIN 591103, Karnataka, India.')
WHERE id = 'primary';

-- 1.4 Customer enquiries: link to authenticated user & product
ALTER TABLE IF EXISTS customer_enquiries
  ADD COLUMN IF NOT EXISTS user_id UUID,
  ADD COLUMN IF NOT EXISTS product_id VARCHAR(100) REFERENCES products(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS variant_id VARCHAR(100);

-- --------------------------------------------------------------------------------------
-- 2. NEW TABLES FOR BOOKING PAYMENTS, COLLECTIONS, REFUNDS, WEBHOOKS, NOTIFICATIONS
-- --------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS booking_payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id VARCHAR(100) NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID,
  payment_stage VARCHAR(30) NOT NULL CHECK (payment_stage IN ('online_advance_10', 'online_full_100', 'store_balance')),
  gateway VARCHAR(30) NOT NULL CHECK (gateway IN ('razorpay', 'in_store')),
  razorpay_order_id VARCHAR(100),
  razorpay_payment_id VARCHAR(100) UNIQUE,
  razorpay_signature VARCHAR(255),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  status VARCHAR(30) NOT NULL CHECK (status IN ('created', 'verified', 'captured', 'failed', 'refunded')),
  in_store_method VARCHAR(30),
  collected_by VARCHAR(150),
  raw_gateway_meta JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS webhook_events (
  event_id VARCHAR(150) PRIMARY KEY,
  event_type VARCHAR(100) NOT NULL,
  razorpay_order_id VARCHAR(100),
  razorpay_payment_id VARCHAR(100),
  status VARCHAR(30) NOT NULL DEFAULT 'processed',
  payload JSONB DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS collections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id VARCHAR(100) UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  verified_by_owner_id UUID,
  verified_by_email VARCHAR(255),
  customer_verified BOOLEAN NOT NULL DEFAULT true,
  balance_collected NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_method VARCHAR(40) NOT NULL DEFAULT 'none',
  payment_reference VARCHAR(120),
  notes TEXT,
  collected_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id VARCHAR(100) NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  payment_id UUID REFERENCES booking_payments(id) ON DELETE SET NULL,
  requested_by UUID,
  reason TEXT NOT NULL,
  refund_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'razorpay_initiated', 'refunded', 'rejected')),
  razorpay_refund_id VARCHAR(100),
  approved_by UUID,
  approved_by_email VARCHAR(255),
  approved_at TIMESTAMPTZ,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notification_queue (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  channel VARCHAR(20) NOT NULL CHECK (channel IN ('gmail', 'whatsapp')),
  event_type VARCHAR(60) NOT NULL,
  dedup_key VARCHAR(180) UNIQUE,
  recipient VARCHAR(200) NOT NULL,
  subject TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'not_configured')),
  attempt_count INT NOT NULL DEFAULT 0,
  last_error TEXT,
  provider_message_id VARCHAR(200),
  next_retry_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS owner_activity_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_user_id UUID,
  actor_email VARCHAR(255),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id VARCHAR(100),
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- --------------------------------------------------------------------------------------
-- 3. INDEXES FOR PERFORMANCE
-- --------------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_orders_booking_status ON orders(booking_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_payment_state ON orders(payment_state);
CREATE INDEX IF NOT EXISTS idx_orders_expires_at ON orders(reservation_expires_at) WHERE booking_status IN ('Reserved', 'Awaiting Store Collection');
CREATE INDEX IF NOT EXISTS idx_orders_customer_phone ON orders(customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order ON orders(razorpay_order_id);
CREATE INDEX IF NOT EXISTS idx_booking_payments_order ON booking_payments(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_user ON customer_enquiries(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_queue_status ON notification_queue(status, channel, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_active_cat_brand ON products(is_active, category_id, brand_id);
CREATE INDEX IF NOT EXISTS idx_owner_logs_created ON owner_activity_logs(created_at DESC);

-- --------------------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) UPDATES
-- --------------------------------------------------------------------------------------
ALTER TABLE booking_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE owner_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_notification_logs ENABLE ROW LEVEL SECURITY;

-- Service role full access on new tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY[
    'booking_payments', 'webhook_events', 'collections', 'refunds',
    'notification_queue', 'owner_activity_logs', 'customer_enquiries', 'whatsapp_notification_logs'
  ]) LOOP
    EXECUTE format('DROP POLICY IF EXISTS "service_role_full_%I" ON %I', tbl, tbl);
    EXECUTE format('CREATE POLICY "service_role_full_%I" ON %I FOR ALL USING (auth.jwt() ->> ''role'' = ''service_role'')', tbl, tbl);
  END LOOP;
END $$;

-- Authenticated storefront catalog read (require login)
DROP POLICY IF EXISTS "public_read_active_products" ON products;
DROP POLICY IF EXISTS "Public can view active products" ON products;
CREATE POLICY "authenticated_read_active_products" ON products
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (
      is_active = true OR EXISTS (
        SELECT 1 FROM profiles p JOIN roles r ON p.role_id = r.id
        WHERE p.auth_user_id = auth.uid() AND r.name = 'owner' AND p.is_active = true
      )
    )
  );

DROP POLICY IF EXISTS "public_read_active_variants" ON product_variants;
CREATE POLICY "authenticated_read_active_variants" ON product_variants
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (
      is_active = true OR EXISTS (
        SELECT 1 FROM profiles p JOIN roles r ON p.role_id = r.id
        WHERE p.auth_user_id = auth.uid() AND r.name = 'owner' AND p.is_active = true
      )
    )
  );

-- Customers can view only their own payments, collections, refunds, and enquiries
DROP POLICY IF EXISTS "customer_read_own_payments" ON booking_payments;
CREATE POLICY "customer_read_own_payments" ON booking_payments
  FOR SELECT USING (
    auth.uid() = user_id OR EXISTS (
      SELECT 1 FROM profiles p JOIN roles r ON p.role_id = r.id
      WHERE p.auth_user_id = auth.uid() AND r.name = 'owner' AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "customer_read_own_enquiries" ON customer_enquiries;
CREATE POLICY "customer_read_own_enquiries" ON customer_enquiries
  FOR SELECT USING (
    auth.uid() = user_id OR EXISTS (
      SELECT 1 FROM profiles p JOIN roles r ON p.role_id = r.id
      WHERE p.auth_user_id = auth.uid() AND r.name = 'owner' AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "customer_read_own_refunds" ON refunds;
CREATE POLICY "customer_read_own_refunds" ON refunds
  FOR SELECT USING (
    auth.uid() = requested_by OR EXISTS (
      SELECT 1 FROM profiles p JOIN roles r ON p.role_id = r.id
      WHERE p.auth_user_id = auth.uid() AND r.name = 'owner' AND p.is_active = true
    )
  );

-- Harden handle_admin_auth_user(): public Google signups ALWAYS receive 'customer' role
CREATE OR REPLACE FUNCTION public.handle_admin_auth_user()
RETURNS TRIGGER AS $$
DECLARE
  v_owner_role_id UUID;
  v_customer_role_id UUID;
BEGIN
  SELECT id INTO v_owner_role_id FROM public.roles WHERE name = 'owner' LIMIT 1;
  SELECT id INTO v_customer_role_id FROM public.roles WHERE name = 'customer' LIMIT 1;

  IF (NEW.raw_app_meta_data->>'role' = 'owner') THEN
    INSERT INTO public.profiles (auth_user_id, role_id, full_name, email, avatar_url, is_active)
    VALUES (
      NEW.id,
      v_owner_role_id,
      COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', 'Shop Owner'),
      LOWER(NEW.email),
      NEW.raw_user_meta_data->>'avatar_url',
      true
    )
    ON CONFLICT (auth_user_id) DO UPDATE
    SET role_id = v_owner_role_id, is_active = true, updated_at = NOW();
  ELSE
    INSERT INTO public.profiles (auth_user_id, role_id, full_name, email, avatar_url, is_active)
    VALUES (
      NEW.id,
      v_customer_role_id,
      COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', SPLIT_PART(NEW.email, '@', 1)),
      LOWER(NEW.email),
      NEW.raw_user_meta_data->>'avatar_url',
      true
    )
    ON CONFLICT (auth_user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- --------------------------------------------------------------------------------------
-- 5. ATOMIC POSTGRESQL RPC FUNCTIONS FOR CONCURRENCY-SAFE RESERVATIONS & COLLECTIONS
-- --------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.reserve_booking_atomic(
  p_order JSONB,
  p_items JSONB,
  p_payment JSONB
)
RETURNS JSONB AS $$
DECLARE
  v_existing_id VARCHAR(100);
  v_order_id VARCHAR(100);
  v_order_number VARCHAR(100);
  v_item JSONB;
  v_variant RECORD;
  v_qty INT;
  v_subtotal NUMERIC(12,2) := 0;
  v_expiry_hours INT := 48;
  v_expires_at TIMESTAMPTZ;
  v_amount_paid NUMERIC(12,2);
  v_balance_due NUMERIC(12,2);
  v_payment_option VARCHAR(30);
  v_payment_state VARCHAR(30);
  v_booking_status VARCHAR(40);
BEGIN
  -- 1. Idempotency check (prevent duplicate bookings for same Razorpay payment or idempotency key)
  IF p_payment->>'razorpay_payment_id' IS NOT NULL THEN
    SELECT order_id INTO v_existing_id
    FROM booking_payments
    WHERE razorpay_payment_id = p_payment->>'razorpay_payment_id'
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      RETURN jsonb_build_object('success', true, 'duplicate', true, 'order_id', v_existing_id);
    END IF;
  END IF;

  IF p_order->>'idempotency_key' IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM orders
    WHERE idempotency_key = p_order->>'idempotency_key'
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      RETURN jsonb_build_object('success', true, 'duplicate', true, 'order_id', v_existing_id);
    END IF;
  END IF;

  -- 2. Read owner-configured reservation expiry hours
  SELECT COALESCE(reservation_expiry_hours, 48) INTO v_expiry_hours
  FROM shop_settings WHERE id = 'primary' LIMIT 1;
  v_expires_at := NOW() + (v_expiry_hours || ' hours')::INTERVAL;

  v_order_id := p_order->>'id';
  v_order_number := p_order->>'order_number';
  v_payment_option := p_order->>'payment_option';

  -- 3. Lock variants deterministically and verify stock
  FOR v_item IN
    SELECT value FROM jsonb_array_elements(p_items) AS value ORDER BY value->>'variant_id'
  LOOP
    v_qty := (v_item->>'quantity')::INT;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid quantity for variant %', v_item->>'variant_id';
    END IF;

    SELECT pv.*, p.title AS product_title, p.images AS product_images
    INTO v_variant
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE pv.id = (v_item->>'variant_id') AND pv.is_active = true
    FOR UPDATE OF pv;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product variant % not found or inactive', v_item->>'variant_id';
    END IF;

    IF v_variant.stock_quantity < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (available: %, requested: %)', v_variant.product_title, v_variant.stock_quantity, v_qty;
    END IF;

    v_subtotal := v_subtotal + (v_variant.selling_price * v_qty);
  END LOOP;

  v_amount_paid := (p_payment->>'amount')::NUMERIC(12,2);
  v_balance_due := GREATEST(0, v_subtotal - v_amount_paid);

  IF v_payment_option = 'advance_10' THEN
    v_payment_state := 'Partially Paid';
  ELSE
    v_payment_state := 'Fully Paid';
  END IF;
  v_booking_status := 'Reserved';

  -- 4. Insert Order / Booking header
  INSERT INTO orders (
    id, order_number, user_id, customer_name, customer_email, customer_phone,
    shipping_address, fulfillment_type, booking_type, payment_option,
    booking_status, payment_state, subtotal, tax_amount, shipping_fee, discount_amount,
    grand_total, amount_paid, balance_due, payment_method, payment_status, status,
    reserved_at, reservation_expires_at, razorpay_order_id, razorpay_payment_id,
    idempotency_key, booking_qr_token, notes, created_at, updated_at
  ) VALUES (
    v_order_id,
    v_order_number,
    (p_order->>'user_id')::UUID,
    p_order->>'customer_name',
    p_order->>'customer_email',
    p_order->>'customer_phone',
    NULL,
    'pickup',
    'store_collection',
    v_payment_option,
    v_booking_status,
    v_payment_state,
    v_subtotal,
    0,
    0,
    0,
    v_subtotal,
    v_amount_paid,
    v_balance_due,
    'razorpay',
    CASE WHEN v_payment_state = 'Fully Paid' THEN 'paid' ELSE 'partially_paid' END,
    'confirmed',
    NOW(),
    v_expires_at,
    p_payment->>'razorpay_order_id',
    p_payment->>'razorpay_payment_id',
    p_order->>'idempotency_key',
    p_order->>'booking_qr_token',
    p_order->>'notes',
    NOW(),
    NOW()
  );

  -- 5. Insert Order Items, Deduct Stock, Increment Reserved Qty, Record Inventory Movement
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) AS value
  LOOP
    v_qty := (v_item->>'quantity')::INT;

    SELECT pv.*, p.title AS product_title, p.images AS product_images
    INTO v_variant
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE pv.id = (v_item->>'variant_id');

    INSERT INTO order_items (
      order_id, product_id, variant_id, product_title, product_name,
      variant_name, variant_details, sku, quantity, unit_price, tax_rate, tax_amount, total_price, image
    ) VALUES (
      v_order_id,
      v_variant.product_id,
      v_variant.id,
      v_variant.product_title,
      v_variant.product_title,
      TRIM(CONCAT(COALESCE(v_variant.color, ''), ' ', COALESCE(v_variant.ram, ''), ' ', COALESCE(v_variant.storage, ''))),
      TRIM(CONCAT(COALESCE(v_variant.color, ''), ' ', COALESCE(v_variant.ram, ''), ' ', COALESCE(v_variant.storage, ''))),
      v_variant.sku,
      v_qty,
      v_variant.selling_price,
      0,
      0,
      v_variant.selling_price * v_qty,
      COALESCE(v_variant.product_images->>0, '')
    );

    UPDATE product_variants
    SET
      stock_quantity = stock_quantity - v_qty,
      reserved_quantity = reserved_quantity + v_qty
    WHERE id = v_variant.id;

    INSERT INTO inventory_movements (
      variant_id, quantity_change, movement_type, reference_type, reference_id, notes, performed_by
    ) VALUES (
      v_variant.id,
      -v_qty,
      'booking_reserved',
      'booking',
      v_order_id,
      FORMAT('Reserved for Booking #%s (%s)', v_order_number, v_payment_state),
      COALESCE(p_order->>'customer_email', 'Customer')
    );
  END LOOP;

  -- 6. Insert verified payment record
  INSERT INTO booking_payments (
    order_id, user_id, payment_stage, gateway, razorpay_order_id,
    razorpay_payment_id, razorpay_signature, amount, currency, status, raw_gateway_meta
  ) VALUES (
    v_order_id,
    (p_order->>'user_id')::UUID,
    CASE WHEN v_payment_option = 'advance_10' THEN 'online_advance_10' ELSE 'online_full_100' END,
    'razorpay',
    p_payment->>'razorpay_order_id',
    p_payment->>'razorpay_payment_id',
    p_payment->>'razorpay_signature',
    v_amount_paid,
    'INR',
    'verified',
    COALESCE(p_payment->'raw_gateway_meta', '{}'::jsonb)
  );

  RETURN jsonb_build_object(
    'success', true,
    'duplicate', false,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'grand_total', v_subtotal,
    'amount_paid', v_amount_paid,
    'balance_due', v_balance_due,
    'reservation_expires_at', v_expires_at
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.confirm_store_collection_atomic(
  p_order_id TEXT,
  p_owner_id UUID,
  p_owner_email TEXT,
  p_payment_method TEXT,
  p_payment_ref TEXT,
  p_notes TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
BEGIN
  SELECT * INTO v_order
  FROM orders
  WHERE id = p_order_id OR order_number = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking % not found', p_order_id;
  END IF;

  IF v_order.booking_status = 'Collected' THEN
    RETURN jsonb_build_object('success', true, 'already_collected', true, 'order_id', v_order.id);
  END IF;

  IF v_order.booking_status NOT IN ('Reserved', 'Awaiting Store Collection') THEN
    RAISE EXCEPTION 'Cannot collect booking in status %', v_order.booking_status;
  END IF;

  -- If balance is due, record the in-store collection payment
  IF v_order.balance_due > 0 THEN
    INSERT INTO booking_payments (
      order_id, user_id, payment_stage, gateway, amount, currency, status,
      in_store_method, collected_by, raw_gateway_meta
    ) VALUES (
      v_order.id,
      v_order.user_id,
      'store_balance',
      'in_store',
      v_order.balance_due,
      'INR',
      'captured',
      COALESCE(p_payment_method, 'cash'),
      p_owner_email,
      jsonb_build_object('reference', p_payment_ref, 'notes', p_notes)
    );
  END IF;

  -- Release reserved_quantity counters (stock was already deducted at reservation)
  FOR v_item IN SELECT variant_id, quantity FROM order_items WHERE order_id = v_order.id LOOP
    UPDATE product_variants
    SET reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
    WHERE id = v_item.variant_id;
  END LOOP;

  -- Update booking to Collected & Fully Paid
  UPDATE orders
  SET
    booking_status = 'Collected',
    status = 'delivered',
    payment_state = 'Fully Paid',
    payment_status = 'paid',
    amount_paid = grand_total,
    balance_due = 0,
    collected_at = NOW(),
    collected_by = p_owner_email,
    collection_payment_method = COALESCE(p_payment_method, 'none'),
    collection_notes = p_notes,
    updated_at = NOW()
  WHERE id = v_order.id;

  INSERT INTO collections (
    order_id, verified_by_owner_id, verified_by_email, customer_verified,
    balance_collected, payment_method, payment_reference, notes
  ) VALUES (
    v_order.id, p_owner_id, p_owner_email, true,
    v_order.balance_due, COALESCE(p_payment_method, 'none'), p_payment_ref, p_notes
  );

  INSERT INTO owner_activity_logs (
    actor_user_id, actor_email, action, entity_type, entity_id, details
  ) VALUES (
    p_owner_id, p_owner_email, 'CONFIRM_STORE_COLLECTION', 'booking', v_order.id,
    jsonb_build_object('order_number', v_order.order_number, 'balance_collected', v_order.balance_due, 'method', p_payment_method)
  );

  RETURN jsonb_build_object('success', true, 'order_id', v_order.id, 'order_number', v_order.order_number);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.release_booking_stock_atomic(
  p_order_id TEXT,
  p_new_status TEXT,
  p_actor_email TEXT,
  p_reason TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
BEGIN
  SELECT * INTO v_order
  FROM orders
  WHERE id = p_order_id OR order_number = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking % not found', p_order_id;
  END IF;

  IF v_order.booking_status IN ('Cancelled', 'Expired', 'Refunded', 'Collected') THEN
    RETURN jsonb_build_object('success', true, 'already_finalized', true, 'booking_status', v_order.booking_status);
  END IF;

  -- Restore stock atomically
  FOR v_item IN SELECT variant_id, quantity FROM order_items WHERE order_id = v_order.id LOOP
    UPDATE product_variants
    SET
      stock_quantity = stock_quantity + v_item.quantity,
      reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
    WHERE id = v_item.variant_id;

    INSERT INTO inventory_movements (
      variant_id, quantity_change, movement_type, reference_type, reference_id, notes, performed_by
    ) VALUES (
      v_item.variant_id,
      v_item.quantity,
      CASE WHEN p_new_status = 'Expired' THEN 'reservation_expired' ELSE 'booking_cancelled' END,
      'booking',
      v_order.id,
      COALESCE(p_reason, FORMAT('Stock released (%s)', p_new_status)),
      COALESCE(p_actor_email, 'System')
    );
  END LOOP;

  UPDATE orders
  SET
    booking_status = p_new_status,
    status = CASE WHEN p_new_status IN ('Cancelled', 'Expired') THEN 'cancelled' ELSE status END,
    updated_at = NOW()
  WHERE id = v_order.id;

  INSERT INTO owner_activity_logs (
    actor_email, action, entity_type, entity_id, details
  ) VALUES (
    p_actor_email, 'RELEASE_BOOKING_STOCK', 'booking', v_order.id,
    jsonb_build_object('order_number', v_order.order_number, 'new_status', p_new_status, 'reason', p_reason)
  );

  RETURN jsonb_build_object('success', true, 'order_id', v_order.id, 'booking_status', p_new_status);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

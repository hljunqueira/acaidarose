-- Migration: Link QR Code / POS orders to Loyalty Customer & Voucher Code
-- 100% Idempotente

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS loyalty_customer_id UUID REFERENCES loyalty_customers(id) ON DELETE SET NULL;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS loyalty_username VARCHAR(80);

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS loyalty_voucher_code VARCHAR(40);

CREATE INDEX IF NOT EXISTS idx_orders_loyalty_customer
  ON orders (loyalty_customer_id)
  WHERE loyalty_customer_id IS NOT NULL;

-- Migration: Multi-Store FIFO Origin Tracking, B2B Clearing (Option A) & Store Point Requests
-- 100% Idempotente

-- 1. Rastreio FIFO e fonte de financiamento em loyalty_transactions
ALTER TABLE loyalty_transactions
  ADD COLUMN IF NOT EXISTS remaining_points INTEGER NOT NULL DEFAULT 0;

ALTER TABLE loyalty_transactions
  ADD COLUMN IF NOT EXISTS funding_source VARCHAR(30) DEFAULT 'STORE_SALE';

CREATE INDEX IF NOT EXISTS idx_loyalty_tx_fifo_lookup
  ON loyalty_transactions (customer_id, created_at ASC)
  WHERE type = 'CREDIT' AND remaining_points > 0;

-- 2. Valor de compensação B2B (CMV) configurável por prémio (Opção A — zero fallback 2,00 €)
ALTER TABLE loyalty_rewards
  ADD COLUMN IF NOT EXISTS clearing_cost_eur NUMERIC(10, 2);

-- 3. Snapshot imutável de custo em pontos e valor de compensação no voucher
ALTER TABLE loyalty_vouchers
  ADD COLUMN IF NOT EXISTS points_cost_snapshot INTEGER;

ALTER TABLE loyalty_vouchers
  ADD COLUMN IF NOT EXISTS clearing_cost_snapshot NUMERIC(10, 2);

-- 4. Alocações FIFO por loja de origem (permite clearing proporcional exato e estorno reversível)
CREATE TABLE IF NOT EXISTS loyalty_voucher_point_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voucher_id UUID NOT NULL REFERENCES loyalty_vouchers(id) ON DELETE CASCADE,
  credit_transaction_id UUID NOT NULL REFERENCES loyalty_transactions(id) ON DELETE CASCADE,
  origin_tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  points_allocated INTEGER NOT NULL CHECK (points_allocated > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'ALLOCATED' CHECK (status IN ('ALLOCATED', 'REDEEMED', 'REFUNDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loyalty_vpa_voucher
  ON loyalty_voucher_point_allocations (voucher_id);

CREATE INDEX IF NOT EXISTS idx_loyalty_vpa_origin
  ON loyalty_voucher_point_allocations (origin_tenant_id, status);

-- 5. Clearing B2B: suportar pontos cobertos + status NEEDS_COST_REVIEW (quando prémio sem CMV definido)
ALTER TABLE loyalty_clearing_settlements
  ADD COLUMN IF NOT EXISTS points_covered INTEGER NOT NULL DEFAULT 0;

ALTER TABLE loyalty_clearing_settlements
  DROP CONSTRAINT IF EXISTS loyalty_clearing_settlements_status_check;

ALTER TABLE loyalty_clearing_settlements
  ADD CONSTRAINT loyalty_clearing_settlements_status_check
  CHECK (status IN ('PENDING', 'NEEDS_COST_REVIEW', 'SETTLED_IN_ROYALTIES'));

-- 6. Solicitações de Pontos (Loja TENANT_ADMIN -> Matriz FRANCHISOR_ADMIN / SUPER_ADMIN)
CREATE TABLE IF NOT EXISTS loyalty_point_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES loyalty_customers(id) ON DELETE CASCADE,
  requested_by_user_id UUID,
  requested_by_name VARCHAR(120),
  points_delta INTEGER NOT NULL CHECK (points_delta > 0),
  order_reference VARCHAR(80),
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by_user_id UUID,
  reviewed_by_name VARCHAR(120),
  review_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loyalty_point_req_tenant
  ON loyalty_point_requests (tenant_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_loyalty_point_req_status
  ON loyalty_point_requests (status, created_at DESC);

-- 7. Backfill idempotente de remaining_points para saldos existentes que ainda estão com remaining_points = 0
DO $$
DECLARE
  cust RECORD;
  tx RECORD;
  rem INTEGER;
  alloc INTEGER;
BEGIN
  FOR cust IN
    SELECT c.id, c.points_balance
    FROM loyalty_customers c
    WHERE c.status = 'ACTIVE'
      AND c.points_balance > 0
      AND NOT EXISTS (
        SELECT 1 FROM loyalty_transactions t
        WHERE t.customer_id = c.id AND t.type = 'CREDIT' AND t.remaining_points > 0
      )
  LOOP
    rem := cust.points_balance;
    FOR tx IN
      SELECT id, points
      FROM loyalty_transactions
      WHERE customer_id = cust.id AND type = 'CREDIT' AND status = 'APPROVED' AND points > 0
      ORDER BY created_at DESC
    LOOP
      EXIT WHEN rem <= 0;
      alloc := LEAST(tx.points, rem);
      UPDATE loyalty_transactions SET remaining_points = alloc WHERE id = tx.id;
      rem := rem - alloc;
    END LOOP;
  END LOOP;
END $$;

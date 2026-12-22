import Razorpay from 'razorpay';
import pool from '@/lib/db.js';

export const PLANS = {
  monthly:  { amount: 99,  days: 30 },
  biannual: { amount: 299, days: 183 },
  annual:   { amount: 499, days: 365 },
};

export function getRazorpay() {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}

// Adds the payment columns on first use (safe to run many times)
let schemaReady = false;
export async function ensureSchema() {
  if (schemaReady) return;
  await pool.query(`ALTER TABLE subscriptions
    ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT,
    ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT`);
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_payment_id_uq
    ON subscriptions (razorpay_payment_id)`);
  schemaReady = true;
}

// Gives the user their plan. The same payment can never be used twice.
export async function activateSubscription({ email, plan, orderId, paymentId }) {
  const p = PLANS[plan];
  if (!p) throw new Error('Unknown plan');
  await ensureSchema();

  const result = await pool.query(
    `INSERT INTO subscriptions
       (user_id, plan, status, expires_at, created_at, razorpay_order_id, razorpay_payment_id)
     SELECT $1::text, $2::text, 'active',
       GREATEST(NOW(), COALESCE(
         (SELECT MAX(expires_at) FROM subscriptions
          WHERE user_id = $1::text AND status = 'active'), NOW()
       )) + ($3::int * INTERVAL '1 day'),
       NOW(), $4::text, $5::text
     ON CONFLICT (razorpay_payment_id) DO NOTHING
     RETURNING expires_at`,
    [email, plan, p.days, orderId, paymentId]
  );

  return {
    activated: result.rows.length > 0,
    expires_at: result.rows[0]?.expires_at || null,
  };
}
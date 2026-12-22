import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { getRazorpay, PLANS, activateSubscription } from '@/lib/razorpay.js';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const session = await getServerSession();
    const email = session?.user?.email;
    if (!email) {
      return NextResponse.json({ error: 'Please log in first' }, { status: 401 });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ error: 'Missing payment details' }, { status: 400 });
    }

    // 1. Check Razorpay's signature
    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(String(razorpay_signature));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
    }

    const rz = getRazorpay();

    // 2. The order must belong to this logged-in user and match the plan price
    const order = await rz.orders.fetch(razorpay_order_id);
    if (order.notes?.email !== email) {
      return NextResponse.json({ error: 'Order does not belong to this account' }, { status: 403 });
    }
    const plan = order.notes?.plan;
    const p = PLANS[plan];
    if (!p || order.amount !== p.amount * 100) {
      return NextResponse.json({ error: 'Order amount mismatch' }, { status: 400 });
    }

    // 3. The payment must really be captured
    let payment = await rz.payments.fetch(razorpay_payment_id);
    if (payment.order_id !== razorpay_order_id || payment.amount !== order.amount) {
      return NextResponse.json({ error: 'Payment mismatch' }, { status: 400 });
    }
    if (payment.status === 'authorized') {
      payment = await rz.payments.capture(razorpay_payment_id, order.amount, 'INR');
    }
    if (payment.status !== 'captured') {
      return NextResponse.json({ error: 'Payment not completed' }, { status: 402 });
    }

    // 4. Give the user their plan
    const result = await activateSubscription({
      email,
      plan,
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
    });

    return NextResponse.json({ success: true, plan, expires_at: result.expires_at });
  } catch (err) {
    console.error('Razorpay verify error:', err);
    return NextResponse.json({ error: 'Could not verify payment' }, { status: 500 });
  }
}
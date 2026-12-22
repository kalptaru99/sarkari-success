import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { getRazorpay, PLANS } from '@/lib/razorpay.js';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const session = await getServerSession();
    const email = session?.user?.email;
    if (!email) {
      return NextResponse.json({ error: 'Please log in first' }, { status: 401 });
    }

    const { plan } = await req.json();
    const selected = PLANS[plan];
    if (!selected) {
      return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });
    }

    // Price comes from the server, so the browser can't change it
    const order = await getRazorpay().orders.create({
      amount: selected.amount * 100, // paise
      currency: 'INR',
      receipt: `ss_${Date.now()}`,
      notes: { plan, email },
    });

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error('Razorpay create-order error:', err);
    return NextResponse.json({ error: 'Could not create order' }, { status: 500 });
  }
}
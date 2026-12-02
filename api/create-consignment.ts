// Vercel serverless function: book a consignment with the courier.
// Currently Steadfast only (the courier with saved API keys). The app sends
// the admin's saved keys plus the order's recipient details in the request
// body; keys are never stored here. This creates a REAL consignment in
// Steadfast, so it is only called from the admin's explicit "Book" action.

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }
  const body =
    typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const courierName = String(body.courierName || 'Steadfast');
  const apiKey = String(body.apiKey || '');
  const secretKey = String(body.secretKey || '');
  const invoice = String(body.invoice || '').trim();
  const recipientName = String(body.recipientName || '').trim();
  const recipientPhone = String(body.recipientPhone || '').trim();
  const recipientAddress = String(body.recipientAddress || '').trim();
  const codAmount = Number(body.codAmount || 0);
  const note = String(body.note || '');
  if (!courierName.toLowerCase().includes('steadfast'))
    return res.json({
      success: false,
      message: 'Booking is only set up for Steadfast yet',
    });
  if (!apiKey || !secretKey)
    return res.json({
      success: false,
      message: 'No Steadfast API keys saved — enter them in Courier Settings first',
    });
  if (!invoice || !recipientName || !recipientPhone || !recipientAddress)
    return res.json({
      success: false,
      message: 'Missing recipient details — check the order first',
    });
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    let r: any;
    try {
      r = await fetch('https://portal.packzy.com/api/v1/create_order', {
        method: 'POST',
        headers: {
          'Api-Key': apiKey,
          'Secret-Key': secretKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          invoice,
          recipient_name: recipientName,
          recipient_phone: recipientPhone,
          recipient_address: recipientAddress,
          cod_amount: codAmount,
          note,
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403)
      return res.json({
        success: false,
        message: 'Steadfast rejected the API keys — check the saved keys',
      });
    const consignment = (data as any)?.consignment || {};
    const trackingCode =
      consignment.tracking_code ||
      consignment.consignment_id ||
      (data as any)?.tracking_code ||
      (data as any)?.consignment_id ||
      '';
    if (!trackingCode)
      return res.json({
        success: false,
        message:
          (data as any)?.message ||
          'Steadfast did not return a consignment — booking failed',
      });
    const trackingIdStr = String(trackingCode);
    return res.json({
      success: true,
      consignmentId: trackingIdStr,
      trackingCode: trackingIdStr,
      trackingUrl: `https://steadfast.com.bd/t/${encodeURIComponent(trackingIdStr)}`,
      message: `Consignment created with Steadfast: ${trackingIdStr}`,
    });
  } catch (e) {
    return res.json({
      success: false,
      message: 'Steadfast API unavailable — try again',
    });
  }
}

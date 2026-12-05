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
  const codAmount = Math.max(0, Number(body.codAmount ?? 0) || 0);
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
    const data: any = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403)
      return res.json({
        success: false,
        message: 'Steadfast rejected the API keys — check the saved keys',
      });

    // Extract any Steadfast validation errors (e.g., invalid phone, duplicate invoice)
    const errorDetails = (() => {
      if (data?.errors && typeof data.errors === 'object') {
        const msgs = Object.values(data.errors)
          .flat()
          .map((v: any) => String(v || '').trim())
          .filter(Boolean);
        if (msgs.length > 0) return msgs.join('; ');
      }
      return String(data?.message || '').trim();
    })();

    const responseStatusNum = Number(data?.status);
    const hasExplicitErrorStatus =
      !r.ok || (Number.isFinite(responseStatusNum) && responseStatusNum !== 200);

    const consignment = data?.consignment && typeof data.consignment === 'object' ? data.consignment : null;
    const rawTrackingCode = String(
      consignment?.tracking_code || data?.tracking_code || ''
    ).trim();
    const rawNumericConsignmentId = String(
      consignment?.consignment_id ?? data?.consignment_id ?? ''
    ).trim();
    const confirmedId = rawTrackingCode || rawNumericConsignmentId;
    const steadfastStatus = String(
      consignment?.status || data?.delivery_status || ''
    ).trim();

    if (hasExplicitErrorStatus || !confirmedId) {
      return res.json({
        success: false,
        message:
          errorDetails ||
          `Steadfast did not confirm the consignment (HTTP ${r.status}) — booking failed`,
      });
    }

    const cleanNumericCid = rawNumericConsignmentId.replace(/^#/, '');
    const formattedConsignmentId = cleanNumericCid
      ? `#${cleanNumericCid}`
      : confirmedId;
    const storedTrackingId =
      cleanNumericCid && rawTrackingCode
        ? `#${cleanNumericCid}|${rawTrackingCode}`
        : confirmedId;

    const trackingUrl = rawTrackingCode
      ? `https://steadfast.com.bd/t/${encodeURIComponent(rawTrackingCode)}`
      : `https://steadfast.com.bd/t/${encodeURIComponent(confirmedId)}`;

    return res.json({
      success: true,
      consignmentId: formattedConsignmentId,
      trackingCode: rawTrackingCode || confirmedId,
      storedTrackingId,
      steadfastConsignmentId: cleanNumericCid || undefined,
      steadfastStatus: steadfastStatus || 'in_review',
      trackingUrl,
      message: steadfastStatus
        ? `Booked in Steadfast: ${formattedConsignmentId} (${steadfastStatus})`
        : `Booked in Steadfast: ${formattedConsignmentId}`,
    });
  } catch (e) {
    return res.json({
      success: false,
      message: 'Steadfast API unavailable — try again',
    });
  }
}

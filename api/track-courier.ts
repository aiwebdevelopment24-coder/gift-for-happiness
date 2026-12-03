// Vercel serverless function: live courier tracking.
// Ported from the local-only Express server (server.ts) so the same
// /api/track-courier contract works on the Vercel deployment. The app sends
// the admin's saved courier keys in the request body; keys are never stored here.

type OrderStatus =
  | 'Order Received'
  | 'Courier Booking'
  | 'Courier Received'
  | 'In Transit'
  | 'Rider Assign'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

function mapCourierStatus(raw: string): {
  status: OrderStatus;
  courierEntered: boolean;
} | null {
  const s = (raw || '').trim().toLowerCase();
  if (!s || s === 'unknown') return null;
  if (s === 'in_review' || s === 'in review' || s === 'booked') {
    return { status: 'Courier Booking', courierEntered: false };
  }
  if (s.includes('deliver')) {
    return { status: 'Delivered', courierEntered: true };
  }
  if (s.includes('return')) {
    return { status: 'Returned', courierEntered: true };
  }
  if (s.includes('cancel')) {
    return { status: 'Cancelled', courierEntered: true };
  }
  if (
    s.includes('assign') ||
    s.includes('rider') ||
    s.includes('out_for_delivery') ||
    s.includes('out for delivery') ||
    s.includes('delivery_man')
  ) {
    return { status: 'Rider Assign', courierEntered: true };
  }
  if (
    s.includes('transit') ||
    s.includes('picked') ||
    s.includes('hub') ||
    s.includes('transferred') ||
    s.includes('on_the_way') ||
    s.includes('sorting')
  ) {
    return { status: 'In Transit', courierEntered: true };
  }
  if (s === 'pending' || s === 'hold' || s.includes('received') || s.includes('entry')) {
    return { status: 'Courier Received', courierEntered: true };
  }
  return { status: 'Courier Received', courierEntered: true };
}

function parseTrackingIdentifier(rawTrackingId: string): {
  consignmentCid: string;
  trackingCode: string;
} {
  const trimmed = (rawTrackingId || '').trim();
  if (!trimmed) return { consignmentCid: '', trackingCode: '' };
  if (trimmed.includes('|')) {
    const [left, right] = trimmed.split('|').map((s) => s.trim());
    const cleanLeft = left.replace(/^#/, '');
    return {
      consignmentCid: /^\d+$/.test(cleanLeft) ? cleanLeft : '',
      trackingCode: right || cleanLeft
    };
  }
  const withoutHash = trimmed.replace(/^#/, '');
  if (/^\d+$/.test(withoutHash)) {
    return { consignmentCid: withoutHash, trackingCode: '' };
  }
  return { consignmentCid: '', trackingCode: withoutHash };
}

async function fetchJson(url: string, init: any, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...init, signal: controller.signal });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }
  const body =
    typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const courierName = String(body.courierName || '');
  const apiKey = String(body.apiKey || '');
  const secretKey = String(body.secretKey || '');
  const trackingId = String(body.trackingId || '').trim();
  if (!trackingId)
    return res.status(400).json({
      success: false,
      message: 'No tracking ID for this order — book the courier first',
    });
  const lower = courierName.toLowerCase();
  try {
    if (lower.includes('steadfast')) {
      if (!apiKey || !secretKey)
        return res.json({
          success: false,
          message: 'No Steadfast API keys saved — update status manually',
        });
      const parsedId = parseTrackingIdentifier(trackingId);
      const endpoint = parsedId.trackingCode
        ? `https://portal.packzy.com/api/v1/status_by_trackingcode/${encodeURIComponent(parsedId.trackingCode)}`
        : `https://portal.packzy.com/api/v1/status_by_cid/${encodeURIComponent(parsedId.consignmentCid)}`;
      const sf = await fetchJson(endpoint, {
        method: 'GET',
        headers: {
          'Api-Key': apiKey,
          'Secret-Key': secretKey,
          'Content-Type': 'application/json',
        },
      });
      if (sf.status === 401 || sf.status === 403)
        return res.json({
          success: false,
          message: 'Steadfast rejected the API keys — check the saved keys',
        });
      const sfPayload: any = sf.data || {};
      const list = Array.isArray(sfPayload?.delivery_status)
        ? sfPayload.delivery_status
        : [];
      const last = list.length
        ? list[list.length - 1]
        : sfPayload?.delivery_status;
      const raw = String(
        typeof last === 'string'
          ? last
          : (last && (last.status || last.delivery_status)) || '',
      )
        .trim()
        .toLowerCase();
      const riderPhone = String(
        sfPayload?.rider_phone ||
          sfPayload?.delivery_man_phone ||
          sfPayload?.rider?.phone ||
          (typeof last === 'object' && last ? last.rider_phone || last.phone || '' : '') ||
          ''
      ).trim();
      const mapped = !raw || raw === 'unknown' ? null : mapCourierStatus(raw);
      if (!mapped)
        return res.json({
          success: false,
          message: `Steadfast returned no status for ${trackingId} — status unchanged`,
        });
      return res.json({
        success: true,
        status: mapped.status,
        rawStatus: raw,
        courierEntered: mapped.courierEntered,
        riderPhone: riderPhone || undefined,
        statusNote: `Steadfast synced (${raw})`,
      });
    }
    if (lower.includes('pathao')) {
      if (!apiKey || !secretKey)
        return res.json({
          success: false,
          message: 'No Pathao API keys saved — update status manually',
        });
      const tokenRes = await fetchJson(
        'https://api-hermes.pathao.com/aladdin/api/v1/issue-token',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            client_id: apiKey,
            client_secret: secretKey,
            grant_type: 'client_credentials',
          }),
        },
      );
      const token = (tokenRes.data as any)?.access_token;
      if (!token)
        return res.json({
          success: false,
          message: 'Pathao token request failed — update status manually',
        });
      const info = await fetchJson(
        `https://api-hermes.pathao.com/aladdin/api/v1/orders/${encodeURIComponent(trackingId)}/info`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        },
      );
      const order = (info.data as any)?.data || {};
      const raw = String(order.order_status || order.delivery_status || '');
      const mapped = mapCourierStatus(raw);
      if (!mapped)
        return res.json({
          success: false,
          message: `Pathao returned no status for ${trackingId} — status unchanged`,
        });
      return res.json({
        success: true,
        status: mapped.status,
        rawStatus: raw,
        courierEntered: mapped.courierEntered,
        statusNote: `Pathao synced (${raw})`,
      });
    }
    if (lower.includes('redx')) {
      if (!apiKey)
        return res.json({
          success: false,
          message: 'No RedX API key saved — update status manually',
        });
      const rx = await fetchJson(
        'https://openapi.redx.com.bd/v1.0.0-beta/tracking/parcel',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'API-ACCESS-KEY': `Bearer ${apiKey}`,
          },
          body: JSON.stringify({ tracking_id: trackingId }),
        },
      );
      const tracking = Array.isArray((rx.data as any)?.tracking)
        ? (rx.data as any).tracking
        : [];
      const latest = tracking.length ? tracking[tracking.length - 1] : null;
      const raw = String(
        (latest && (latest.status || latest.delivery_status)) ||
          (rx.data as any)?.status ||
          '',
      );
      const mapped = mapCourierStatus(raw);
      if (!mapped)
        return res.json({
          success: false,
          message: `RedX returned no status for ${trackingId} — status unchanged`,
        });
      return res.json({
        success: true,
        status: mapped.status,
        rawStatus: raw,
        courierEntered: mapped.courierEntered,
        statusNote: `RedX synced (${raw})`,
      });
    }
    if (!apiKey)
      return res.json({
        success: false,
        message: `No API key set for ${courierName} — update status manually`,
      });
    return res.json({
      success: false,
      message: `${courierName} live tracking is not configured — update status manually`,
    });
  } catch (e) {
    return res.json({
      success: false,
      message: 'Courier API unavailable — status unchanged',
    });
  }
}

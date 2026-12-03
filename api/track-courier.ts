// Vercel serverless function: live courier tracking.
// Ported from the local-only Express server (server.ts) so the same
// /api/track-courier contract works on the Vercel deployment. The app sends
// the admin's saved courier keys in the request body; keys are never stored here.

type OrderStatus =
  | 'Order Received'
  | 'Processing'
  | 'Handed Over to Courier'
  | 'In Transit'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

function mapCourierStatus(raw: string): OrderStatus | null {
  const s = (raw || '').toLowerCase();
  if (!s) return null;
  if (s.includes('deliver')) return 'Delivered';
  if (s.includes('return')) return 'Returned';
  if (s.includes('cancel')) return 'Cancelled';
  if (
    s.includes('transit') ||
    s.includes('picked') ||
    s.includes('hub') ||
    s.includes('transferred') ||
    s.includes('out for delivery')
  )
    return 'In Transit';
  return 'Handed Over to Courier';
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
      const sf = await fetchJson(
        `https://portal.packzy.com/api/v1/status_by_trackingcode/${encodeURIComponent(trackingId)}`,
        {
          method: 'GET',
          headers: {
            'Api-Key': apiKey,
            'Secret-Key': secretKey,
            'Content-Type': 'application/json',
          },
        },
      );
      if (sf.status === 401 || sf.status === 403)
        return res.json({
          success: false,
          message: 'Steadfast rejected the API keys — check the saved keys',
        });
      const list = Array.isArray((sf.data as any)?.delivery_status)
        ? (sf.data as any).delivery_status
        : [];
      const last = list.length
        ? list[list.length - 1]
        : (sf.data as any)?.delivery_status;
      const raw = String(
        typeof last === 'string'
          ? last
          : (last && (last.status || last.delivery_status)) || '',
      )
        .trim()
        .toLowerCase();
      const mapped = !raw || raw === 'unknown' ? null : mapCourierStatus(raw);
      if (!mapped)
        return res.json({
          success: false,
          message: `Steadfast returned no status for ${trackingId} — status unchanged`,
        });
      return res.json({
        success: true,
        status: mapped,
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
        status: mapped,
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
        status: mapped,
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

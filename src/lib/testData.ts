import type { SupabaseClient } from '@supabase/supabase-js';
import {
  ADMIN_EMAIL,
  EMPTY_TEST_DATA_REGISTRY,
  type Order,
  type Product,
  type Profile,
  type TestDataRegistry,
  type WithdrawalRequest
} from '../types';

export type TestDataKind = 'orders' | 'users' | 'withdrawals' | 'products';

// Matches explicit TEST markers (e.g. "TEST", "Test Seller", "test1@...", "+testseller", "__TEST__")
// while avoiding false positives on normal words like "contest" or "latest".
const TEST_MARKER_REGEX =
  /(?:^|[\s_\-.+(\[/])test(?:$|[\s_\-.)\]/0-9@]|ing\b|seller|user|order|item|product|data)/i;

export function hasTestMarker(value?: string | null): boolean {
  const s = String(value || '').trim();
  if (!s) return false;
  return TEST_MARKER_REGEX.test(s);
}

export function isAdminProfile(profile?: Profile | null): boolean {
  if (!profile) return false;
  return (
    profile.role === 'admin' ||
    String(profile.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

export function parseTestDataRegistry(raw?: string | null): TestDataRegistry {
  if (!raw) {
    return { orders: [], users: [], withdrawals: [], products: [] };
  }
  try {
    const parsed = JSON.parse(raw);
    const cleanIds = (arr: unknown): string[] =>
      Array.isArray(arr)
        ? Array.from(new Set(arr.map((v) => String(v || '').trim()).filter(Boolean)))
        : [];
    return {
      orders: cleanIds(parsed?.orders),
      users: cleanIds(parsed?.users),
      withdrawals: cleanIds(parsed?.withdrawals),
      products: cleanIds(parsed?.products)
    };
  } catch {
    return { ...EMPTY_TEST_DATA_REGISTRY, orders: [], users: [], withdrawals: [], products: [] };
  }
}

export function getUserTestReason(profile: Profile, registry: TestDataRegistry): string | null {
  // Safety: never flag or delete admin accounts as test data
  if (isAdminProfile(profile)) return null;

  const manuallyMarked = registry.users.includes(profile.id);
  const markerReasons: string[] = [];
  if (hasTestMarker(profile.name)) markerReasons.push('name contains TEST');
  if (hasTestMarker(profile.email)) markerReasons.push('email contains TEST');
  if (hasTestMarker(profile.phone)) markerReasons.push('phone contains TEST');
  if (hasTestMarker(profile.shop_name)) markerReasons.push('shop name contains TEST');

  if (markerReasons.length > 0 && manuallyMarked) {
    return `Manually marked + ${markerReasons[0]}`;
  }
  if (markerReasons.length > 0) {
    return `Auto-flagged: ${markerReasons[0]}`;
  }
  if (manuallyMarked) {
    return 'Manually marked as test data';
  }
  if (profile.is_test === true) {
    return 'Flagged as test data (is_test)';
  }
  return null;
}

export function getProductTestReason(product: Product, registry: TestDataRegistry): string | null {
  const manuallyMarked = registry.products.includes(product.id);
  const markerReasons: string[] = [];
  if (hasTestMarker(product.title)) markerReasons.push('title contains TEST');
  if (hasTestMarker(product.description)) markerReasons.push('description contains TEST');

  if (markerReasons.length > 0 && manuallyMarked) {
    return `Manually marked + ${markerReasons[0]}`;
  }
  if (markerReasons.length > 0) {
    return `Auto-flagged: ${markerReasons[0]}`;
  }
  if (manuallyMarked) {
    return 'Manually marked as test data';
  }
  if (product.is_test === true) {
    return 'Flagged as test data (is_test)';
  }
  return null;
}

export function getOrderTestReason(
  order: Order,
  registry: TestDataRegistry,
  profiles: Profile[]
): string | null {
  const manuallyMarked = registry.orders.includes(order.id);
  const markerReasons: string[] = [];
  if (hasTestMarker(order.customerName)) markerReasons.push('customer name contains TEST');
  if (hasTestMarker(order.customerPhone)) markerReasons.push('customer phone contains TEST');
  if (hasTestMarker(order.customerAddress)) markerReasons.push('address contains TEST');
  if (hasTestMarker(order.giftNote)) markerReasons.push('note contains TEST');
  if (hasTestMarker(order.tracking_id)) markerReasons.push('tracking ID contains TEST');

  if (markerReasons.length > 0 && manuallyMarked) {
    return `Manually marked + ${markerReasons[0]}`;
  }
  if (markerReasons.length > 0) {
    return `Auto-flagged: ${markerReasons[0]}`;
  }
  if (manuallyMarked) {
    return 'Manually marked as test data';
  }

  if (order.buyer_id) {
    const buyer = profiles.find((p) => p.id === order.buyer_id);
    if (buyer && getUserTestReason(buyer, registry)) {
      return `Auto-flagged: belongs to test user (${buyer.name})`;
    }
  }
  if (order.is_test === true) {
    return 'Flagged as test data (is_test)';
  }
  return null;
}

export function getWithdrawalTestReason(
  wdr: WithdrawalRequest,
  registry: TestDataRegistry,
  profiles: Profile[]
): string | null {
  const manuallyMarked = registry.withdrawals.includes(wdr.id);
  const hasNumMarker = hasTestMarker(wdr.number);

  if (hasNumMarker && manuallyMarked) {
    return 'Manually marked + account number contains TEST';
  }
  if (hasNumMarker) {
    return 'Auto-flagged: account number contains TEST';
  }
  if (manuallyMarked) {
    return 'Manually marked as test data';
  }

  if (wdr.user_id) {
    const user = profiles.find((p) => p.id === wdr.user_id);
    if (user && getUserTestReason(user, registry)) {
      return `Auto-flagged: belongs to test user (${user.name})`;
    }
  }
  if (wdr.is_test === true) {
    return 'Flagged as test data (is_test)';
  }
  return null;
}

export async function fetchTestDataRegistry(client: SupabaseClient): Promise<TestDataRegistry> {
  const { data } = await client
    .from('site_settings')
    .select('value')
    .eq('key', 'test_data_registry')
    .maybeSingle();
  return parseTestDataRegistry(data?.value ? String(data.value) : null);
}

export async function saveTestDataRegistry(
  client: SupabaseClient,
  registry: TestDataRegistry
): Promise<void> {
  const value = JSON.stringify({
    orders: Array.from(new Set(registry.orders)),
    users: Array.from(new Set(registry.users)),
    withdrawals: Array.from(new Set(registry.withdrawals)),
    products: Array.from(new Set(registry.products))
  });
  const { data: existing } = await client
    .from('site_settings')
    .select('key')
    .eq('key', 'test_data_registry')
    .maybeSingle();
  if (existing) {
    const { error } = await client
      .from('site_settings')
      .update({ value })
      .eq('key', 'test_data_registry');
    if (error) throw error;
  } else {
    const { error } = await client
      .from('site_settings')
      .insert({ key: 'test_data_registry', value });
    if (error) throw error;
  }
}

export async function registerTestIdInDb(
  client: SupabaseClient,
  kind: TestDataKind,
  id: string
): Promise<TestDataRegistry> {
  const current = await fetchTestDataRegistry(client);
  if (current[kind].includes(id)) return current;
  const next: TestDataRegistry = {
    ...current,
    [kind]: [...current[kind], id]
  };
  await saveTestDataRegistry(client, next);
  return next;
}

export async function markRecordAsTestDataInDb(
  client: SupabaseClient,
  currentRegistry: TestDataRegistry,
  kind: TestDataKind,
  id: string
): Promise<TestDataRegistry> {
  const next: TestDataRegistry = {
    ...currentRegistry,
    [kind]: Array.from(new Set([...currentRegistry[kind], id]))
  };
  await saveTestDataRegistry(client, next);
  return next;
}

export async function unmarkRecordAsTestDataInDb(
  client: SupabaseClient,
  currentRegistry: TestDataRegistry,
  kind: TestDataKind,
  id: string
): Promise<TestDataRegistry> {
  const next: TestDataRegistry = {
    ...currentRegistry,
    [kind]: currentRegistry[kind].filter((item) => item !== id)
  };
  await saveTestDataRegistry(client, next);
  return next;
}

export async function pruneDeletedTestIdsInDb(
  client: SupabaseClient,
  currentRegistry: TestDataRegistry,
  deleted: Partial<Record<TestDataKind, string[]>>
): Promise<TestDataRegistry> {
  const removeSet = (list: string[], ids?: string[]) => {
    if (!ids || ids.length === 0) return list;
    const set = new Set(ids);
    return list.filter((id) => !set.has(id));
  };
  const next: TestDataRegistry = {
    orders: removeSet(currentRegistry.orders, deleted.orders),
    users: removeSet(currentRegistry.users, deleted.users),
    withdrawals: removeSet(currentRegistry.withdrawals, deleted.withdrawals),
    products: removeSet(currentRegistry.products, deleted.products)
  };
  await saveTestDataRegistry(client, next);
  return next;
}

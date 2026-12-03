import type { SupabaseClient } from '@supabase/supabase-js';
import {
  ADMIN_EMAIL,
  type Order,
  type Product,
  type Profile,
  type TestDataRegistry,
  type WithdrawalRequest
} from '../types';

export type TestDataKind = 'orders' | 'users' | 'withdrawals' | 'products';

// Used ONLY at record creation time when a user explicitly includes a standalone "TEST" token
// (e.g., "TEST Customer", "TEST-01700000001", "test_user@example.com").
// NEVER used retroactively to scan or delete existing records that do not have an explicit is_test = true flag.
const EXPLICIT_TEST_TOKEN_REGEX =
  /(?:^|[\s_\-+(/\[])TEST(?:$|[\s_\-.)\]/0-9@:])/i;

export function hasTestMarker(value?: string | null): boolean {
  const s = String(value || '').trim();
  if (!s) return false;
  return EXPLICIT_TEST_TOKEN_REGEX.test(s);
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
    return { orders: [], users: [], withdrawals: [], products: [], reasons: {} };
  }
  try {
    const parsed = JSON.parse(raw);
    const cleanIds = (arr: unknown): string[] =>
      Array.isArray(arr)
        ? Array.from(new Set(arr.map((v) => String(v || '').trim()).filter(Boolean)))
        : [];
    const cleanReasons: Record<string, string> = {};
    if (parsed?.reasons && typeof parsed.reasons === 'object') {
      for (const [k, v] of Object.entries(parsed.reasons)) {
        const key = String(k || '').trim();
        const val = String(v || '').trim();
        if (key && val) cleanReasons[key] = val;
      }
    }
    return {
      orders: cleanIds(parsed?.orders),
      users: cleanIds(parsed?.users),
      withdrawals: cleanIds(parsed?.withdrawals),
      products: cleanIds(parsed?.products),
      reasons: cleanReasons
    };
  } catch {
    return { orders: [], users: [], withdrawals: [], products: [], reasons: {} };
  }
}

function getStoredReason(registry: TestDataRegistry, id: string, fallback: string): string {
  const stored = registry.reasons?.[id];
  return stored && stored.trim() ? stored.trim() : fallback;
}

/**
 * STRICT EXPLICIT TEST-DATA CHECKS:
 * A record is test data IF AND ONLY IF its explicit is_test flag is strictly true
 * (either `record.is_test === true` from the DB column or its ID is explicitly recorded
 * in `test_data_registry` at creation time or via Admin's "Mark as test data").
 *
 * NEVER treats is_test === false, null, or undefined as test data.
 * NEVER runs heuristic regex checks against existing records.
 * NEVER transitively flags an order or withdrawal just because a user is flagged.
 * NEVER flags admin accounts.
 */
export function isExplicitTestUser(profile: Profile, registry: TestDataRegistry): boolean {
  if (!profile || isAdminProfile(profile)) return false;
  return profile.is_test === true || registry.users.includes(profile.id);
}

export function isExplicitTestProduct(product: Product, registry: TestDataRegistry): boolean {
  if (!product) return false;
  return product.is_test === true || registry.products.includes(product.id);
}

export function isExplicitTestOrder(order: Order, registry: TestDataRegistry): boolean {
  if (!order) return false;
  return order.is_test === true || registry.orders.includes(order.id);
}

export function isExplicitTestWithdrawal(wdr: WithdrawalRequest, registry: TestDataRegistry): boolean {
  if (!wdr) return false;
  return wdr.is_test === true || registry.withdrawals.includes(wdr.id);
}

export function getUserTestReason(profile: Profile, registry: TestDataRegistry): string | null {
  if (!isExplicitTestUser(profile, registry)) return null;
  if (registry.users.includes(profile.id)) {
    return getStoredReason(registry, profile.id, 'Explicitly marked as test data (is_test = true)');
  }
  return 'Explicitly flagged as test data (is_test = true)';
}

export function getProductTestReason(product: Product, registry: TestDataRegistry): string | null {
  if (!isExplicitTestProduct(product, registry)) return null;
  if (registry.products.includes(product.id)) {
    return getStoredReason(registry, product.id, 'Explicitly marked as test data (is_test = true)');
  }
  return 'Explicitly flagged as test data (is_test = true)';
}

export function getOrderTestReason(
  order: Order,
  registry: TestDataRegistry,
  _profiles?: Profile[]
): string | null {
  if (!isExplicitTestOrder(order, registry)) return null;
  if (registry.orders.includes(order.id)) {
    return getStoredReason(registry, order.id, 'Explicitly marked as test data (is_test = true)');
  }
  return 'Explicitly flagged as test data (is_test = true)';
}

export function getWithdrawalTestReason(
  wdr: WithdrawalRequest,
  registry: TestDataRegistry,
  _profiles?: Profile[]
): string | null {
  if (!isExplicitTestWithdrawal(wdr, registry)) return null;
  if (registry.withdrawals.includes(wdr.id)) {
    return getStoredReason(registry, wdr.id, 'Explicitly marked as test data (is_test = true)');
  }
  return 'Explicitly flagged as test data (is_test = true)';
}

export interface TestDataDeletionImpact {
  testOrders: Order[];
  testUsers: Profile[];
  testWithdrawals: WithdrawalRequest[];
  testProducts: Product[];
  blockedUserConflicts: Record<string, string[]>;
  blockedProductConflicts: Record<string, string[]>;
  allConflicts: string[];
}

function shortRef(prefix: string, id: string): string {
  return `${prefix}-${String(id || '').slice(0, 6).toUpperCase()}`;
}

/**
 * Pre-flight safety audit before deleting test data (single or bulk).
 * Detects whether deleting any candidate test user or test product would affect
 * ANY real (non-test) order or real (non-test) withdrawal.
 */
export function analyzeTestDataDeletionImpact(input: {
  orders: Order[];
  profiles: Profile[];
  withdrawals: WithdrawalRequest[];
  products: Product[];
  registry: TestDataRegistry;
  currentAdminId?: string | null;
  targetUserIds?: string[];
  targetProductIds?: string[];
}): TestDataDeletionImpact {
  const testOrders = input.orders.filter((o) => isExplicitTestOrder(o, input.registry));
  const testOrderIds = new Set(testOrders.map((o) => o.id));
  const nonTestOrders = input.orders.filter((o) => !testOrderIds.has(o.id));

  const testWithdrawals = input.withdrawals.filter((w) => isExplicitTestWithdrawal(w, input.registry));
  const testWithdrawalIds = new Set(testWithdrawals.map((w) => w.id));
  const nonTestWithdrawals = input.withdrawals.filter((w) => !testWithdrawalIds.has(w.id));

  const testUsers = input.profiles.filter(
    (p) =>
      p.id !== input.currentAdminId &&
      !isAdminProfile(p) &&
      isExplicitTestUser(p, input.registry)
  );
  const testProducts = input.products.filter((p) => isExplicitTestProduct(p, input.registry));

  const usersToCheck = input.targetUserIds
    ? testUsers.filter((u) => input.targetUserIds!.includes(u.id))
    : testUsers;
  const productsToCheck = input.targetProductIds
    ? testProducts.filter((p) => input.targetProductIds!.includes(p.id))
    : testProducts;

  const blockedUserConflicts: Record<string, string[]> = {};
  const blockedProductConflicts: Record<string, string[]> = {};
  const allConflicts: string[] = [];

  for (const user of usersToCheck) {
    const conflicts: string[] = [];
    const ownedNonTestOrders = nonTestOrders.filter((o) => o.buyer_id === user.id);
    if (ownedNonTestOrders.length > 0) {
      const codes = ownedNonTestOrders.map((o) => shortRef('ORD', o.id)).join(', ');
      conflicts.push(
        `User "${user.name}" owns ${ownedNonTestOrders.length} non-test order(s): ${codes}`
      );
    }
    const ownedNonTestWithdrawals = nonTestWithdrawals.filter((w) => w.user_id === user.id);
    if (ownedNonTestWithdrawals.length > 0) {
      const codes = ownedNonTestWithdrawals.map((w) => shortRef('WDR', w.id)).join(', ');
      conflicts.push(
        `User "${user.name}" owns ${ownedNonTestWithdrawals.length} non-test withdrawal(s): ${codes}`
      );
    }
    if (conflicts.length > 0) {
      blockedUserConflicts[user.id] = conflicts;
      allConflicts.push(...conflicts);
    }
  }

  for (const prod of productsToCheck) {
    const referencingNonTestOrders = nonTestOrders.filter((o) =>
      (o.items || []).some((item) => item.product_id === prod.id)
    );
    if (referencingNonTestOrders.length > 0) {
      const codes = referencingNonTestOrders.map((o) => shortRef('ORD', o.id)).join(', ');
      const msg = `Product "${prod.title}" is referenced by ${referencingNonTestOrders.length} non-test order(s): ${codes}`;
      blockedProductConflicts[prod.id] = [msg];
      allConflicts.push(msg);
    }
  }

  return {
    testOrders,
    testUsers,
    testWithdrawals,
    testProducts,
    blockedUserConflicts,
    blockedProductConflicts,
    allConflicts
  };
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
  const orders = Array.from(new Set(registry.orders));
  const users = Array.from(new Set(registry.users));
  const withdrawals = Array.from(new Set(registry.withdrawals));
  const products = Array.from(new Set(registry.products));
  const activeIds = new Set([...orders, ...users, ...withdrawals, ...products]);
  const cleanReasons: Record<string, string> = {};
  if (registry.reasons) {
    for (const [id, reason] of Object.entries(registry.reasons)) {
      if (activeIds.has(id) && reason.trim()) {
        cleanReasons[id] = reason.trim();
      }
    }
  }
  const value = JSON.stringify({
    orders,
    users,
    withdrawals,
    products,
    reasons: cleanReasons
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
  id: string,
  reason?: string
): Promise<TestDataRegistry> {
  const current = await fetchTestDataRegistry(client);
  const nextIds = current[kind].includes(id) ? current[kind] : [...current[kind], id];
  const nextReasons = { ...(current.reasons || {}) };
  if (reason && reason.trim()) {
    nextReasons[id] = reason.trim();
  }
  const next: TestDataRegistry = {
    ...current,
    [kind]: nextIds,
    reasons: nextReasons
  };
  await saveTestDataRegistry(client, next);
  return next;
}

export async function markRecordAsTestDataInDb(
  client: SupabaseClient,
  currentRegistry: TestDataRegistry,
  kind: TestDataKind,
  id: string,
  reason = 'Manually marked as test data'
): Promise<TestDataRegistry> {
  const fresh = await fetchTestDataRegistry(client).catch(() => currentRegistry);
  const next: TestDataRegistry = {
    ...fresh,
    [kind]: Array.from(new Set([...fresh[kind], id])),
    reasons: {
      ...(fresh.reasons || {}),
      [id]: reason
    }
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
  const fresh = await fetchTestDataRegistry(client).catch(() => currentRegistry);
  const nextReasons = { ...(fresh.reasons || {}) };
  delete nextReasons[id];
  const next: TestDataRegistry = {
    ...fresh,
    [kind]: fresh[kind].filter((item) => item !== id),
    reasons: nextReasons
  };
  await saveTestDataRegistry(client, next);
  return next;
}

export async function pruneDeletedTestIdsInDb(
  client: SupabaseClient,
  currentRegistry: TestDataRegistry,
  deleted: Partial<Record<TestDataKind, string[]>>
): Promise<TestDataRegistry> {
  const fresh = await fetchTestDataRegistry(client).catch(() => currentRegistry);
  const removeSet = (list: string[], ids?: string[]) => {
    if (!ids || ids.length === 0) return list;
    const set = new Set(ids);
    return list.filter((id) => !set.has(id));
  };
  const allDeleted = new Set([
    ...(deleted.orders || []),
    ...(deleted.users || []),
    ...(deleted.withdrawals || []),
    ...(deleted.products || [])
  ]);
  const nextReasons: Record<string, string> = {};
  for (const [id, reason] of Object.entries(fresh.reasons || {})) {
    if (!allDeleted.has(id)) nextReasons[id] = reason;
  }
  const next: TestDataRegistry = {
    orders: removeSet(fresh.orders, deleted.orders),
    users: removeSet(fresh.users, deleted.users),
    withdrawals: removeSet(fresh.withdrawals, deleted.withdrawals),
    products: removeSet(fresh.products, deleted.products),
    reasons: nextReasons
  };
  await saveTestDataRegistry(client, next);
  return next;
}

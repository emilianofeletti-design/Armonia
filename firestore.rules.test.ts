/**
 * Firestore Security Rules Verification Spec (Dirty Dozen)
 * Validates schema boundaries, identity invariants, and immutability rules
 * synchronized with firebase-blueprint.json and firestore.rules.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Cross-User Profile Read',
    path: '/users/userA',
    operation: 'get',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Unverified Email Profile Create',
    path: '/users/userA',
    operation: 'create',
    auth: { uid: 'userA', email_verified: false },
    payload: { uid: 'userA', displayName: 'Test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Identity Spoofing on Create',
    path: '/users/userA',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userB', displayName: 'Spoofer' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Shadow Field Injection',
    path: '/users/userA',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    payload: { isAdmin: true, displayName: 'Alice' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Immutable createdAt Tampering',
    path: '/users/userA',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Client Timestamp Forgery',
    path: '/users/userA/sessions/sess_1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { userId: 'userA', completedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Orphaned Subcollection Write',
    path: '/users/nonExistentUser/topicMastery/notazione',
    operation: 'create',
    auth: { uid: 'nonExistentUser', email_verified: true },
    payload: { userId: 'nonExistentUser', topicId: 'notazione' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'ID Poisoning Attack',
    path: `/users/userA/sessions/${'x'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { userId: 'userA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Array Resource Exhaustion on recentHashes',
    path: '/users/userA/topicMastery/notazione',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    payload: { recentHashes: Array.from({ length: 100 }, (_, i) => `h_${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Value Poisoning on skillLevel',
    path: '/users/userA',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    payload: { skillLevel: 'superadmin_override' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Immutable PracticeSession Mutation',
    path: '/users/userA/sessions/sess_1',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    payload: { totalScore: 999999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Blanket Users Collection Scrape',
    path: '/users',
    operation: 'list',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-13',
    name: 'Feedback Cross-User Read Attempt',
    path: '/feedback/fb_1',
    operation: 'get',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-14',
    name: 'Feedback Status Tampering by Non-Admin',
    path: '/feedback/fb_1',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    payload: { status: 'resolved' },
    expected: 'PERMISSION_DENIED',
  },
];

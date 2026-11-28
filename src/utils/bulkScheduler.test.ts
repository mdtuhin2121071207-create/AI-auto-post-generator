import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildScheduledSlots,
  computeWorkspaceMetrics,
  deriveTopicTitleFromInput,
  findDueScheduledJobs,
  formatRelativeCountdown,
  parseBulkUrlsInput,
} from './bulkScheduler';
import type { PublishedPostRecord, ScheduledBulkJob } from '../types/automation';

test('deriveTopicTitleFromInput formats MobileDokan product URL slugs cleanly', () => {
  assert.equal(
    deriveTopicTitleFromInput('https://www.mobiledokan.co/product/apple-iphone-18-pro-max/'),
    'Apple Iphone 18 PRO MAX'
  );
  assert.equal(
    deriveTopicTitleFromInput('https://www.mobiledokan.co/product/xiaomi-redmi-note-15-4g/'),
    'Xiaomi Redmi Note 15 4G'
  );
});

test('parseBulkUrlsInput deduplicates lines, caps at maxItems, and rejects unsafe schemes', () => {
  const input = [
    'https://www.mobiledokan.co/product/apple-iphone-18-pro-max/',
    'https://www.mobiledokan.co/product/apple-iphone-18-pro-max/',
    'javascript:alert(1)',
    'https://www.mobiledokan.co/product/samsung-galaxy-s26-ultra/',
  ].join('\n');

  const { items, rejectedLines } = parseBulkUrlsInput(input, 50);
  assert.equal(items.length, 2);
  assert.equal(rejectedLines.length, 1);
  assert.equal(items[0].isUrl, true);
  assert.equal(items[1].sourceUrl, 'https://www.mobiledokan.co/product/samsung-galaxy-s26-ultra/');
});

test('buildScheduledSlots spaces posts sequentially by gapMinutes', () => {
  const base = '2026-11-28T06:00:00.000Z';
  const slots = buildScheduledSlots({
    items: [
      { sourceUrl: 'https://example.com/p1', topicTitle: 'Phone 1', isUrl: true },
      { sourceUrl: 'https://example.com/p2', topicTitle: 'Phone 2', isUrl: true },
      { sourceUrl: 'https://example.com/p3', topicTitle: 'Phone 3', isUrl: true },
    ],
    firstPostAtIso: base,
    gapMinutes: 180,
  });

  assert.equal(slots[0].scheduledForIso, '2026-11-28T06:00:00.000Z');
  assert.equal(slots[1].scheduledForIso, '2026-11-28T09:00:00.000Z');
  assert.equal(slots[2].scheduledForIso, '2026-11-28T12:00:00.000Z');
});

test('findDueScheduledJobs selects only scheduled jobs at or before nowMs sorted oldest first', () => {
  const now = Date.parse('2026-11-28T10:00:00.000Z');
  const jobs: ScheduledBulkJob[] = [
    {
      id: 'j-future',
      ownerId: 'u1',
      sourceUrl: 'https://example.com/future',
      topicTitle: 'Future Phone',
      blogName: 'Mobile Dokanas',
      rewriteMode: 'distinct',
      saveAsDraft: false,
      autoIndex: true,
      scheduledForIso: '2026-11-28T11:00:00.000Z',
      status: 'scheduled',
    },
    {
      id: 'j-due-2',
      ownerId: 'u1',
      sourceUrl: 'https://example.com/due2',
      topicTitle: 'Due Second',
      blogName: 'Mobile Dokanas',
      rewriteMode: 'distinct',
      saveAsDraft: false,
      autoIndex: true,
      scheduledForIso: '2026-11-28T09:30:00.000Z',
      status: 'scheduled',
    },
    {
      id: 'j-due-1',
      ownerId: 'u1',
      sourceUrl: 'https://example.com/due1',
      topicTitle: 'Due First',
      blogName: 'Mobile Dokanas',
      rewriteMode: 'distinct',
      saveAsDraft: false,
      autoIndex: true,
      scheduledForIso: '2026-11-28T09:00:00.000Z',
      status: 'scheduled',
    },
    {
      id: 'j-done',
      ownerId: 'u1',
      sourceUrl: 'https://example.com/done',
      topicTitle: 'Already Published',
      blogName: 'Mobile Dokanas',
      rewriteMode: 'distinct',
      saveAsDraft: false,
      autoIndex: true,
      scheduledForIso: '2026-11-28T08:00:00.000Z',
      status: 'published',
    },
  ];

  const due = findDueScheduledJobs(jobs, now);
  assert.deepEqual(
    due.map((j) => j.id),
    ['j-due-1', 'j-due-2']
  );
});

test('formatRelativeCountdown and computeWorkspaceMetrics return accurate values', () => {
  const now = Date.parse('2026-11-28T10:00:00.000Z');
  assert.equal(formatRelativeCountdown('2026-11-28T09:59:00.000Z', now, 'en'), 'Due now');
  assert.equal(formatRelativeCountdown('2026-11-28T10:25:00.000Z', now, 'en'), 'in 25m');
  assert.equal(formatRelativeCountdown('2026-11-28T13:00:00.000Z', now, 'bn'), '3 ঘণ্টা পর');

  const posts: PublishedPostRecord[] = [
    {
      id: 'p1',
      ownerId: 'u1',
      title: 'Phone A',
      blogName: 'Mobile Dokanas',
      status: 'published',
      indexingStatus: 'submitted',
    },
    {
      id: 'p2',
      ownerId: 'u1',
      title: 'Phone B',
      blogName: 'Mobile Dokanas',
      status: 'published',
      indexingStatus: 'failed',
    },
  ];
  const jobs: ScheduledBulkJob[] = [
    {
      id: 'j1',
      ownerId: 'u1',
      sourceUrl: 'https://example.com/1',
      topicTitle: 'Phone 1',
      blogName: 'Mobile Dokanas',
      rewriteMode: 'distinct',
      saveAsDraft: false,
      autoIndex: true,
      scheduledForIso: '2026-11-28T12:00:00.000Z',
      status: 'scheduled',
    },
    {
      id: 'j2',
      ownerId: 'u1',
      sourceUrl: 'https://example.com/2',
      topicTitle: 'Phone 2',
      blogName: 'Mobile Dokanas',
      rewriteMode: 'distinct',
      saveAsDraft: false,
      autoIndex: true,
      scheduledForIso: '2026-11-28T10:00:00.000Z',
      status: 'publishing',
    },
    {
      id: 'j3',
      ownerId: 'u1',
      sourceUrl: 'https://example.com/3',
      topicTitle: 'Phone 3',
      blogName: 'Mobile Dokanas',
      rewriteMode: 'distinct',
      saveAsDraft: false,
      autoIndex: true,
      scheduledForIso: '2026-11-28T09:00:00.000Z',
      status: 'failed',
    },
  ];

  assert.deepEqual(computeWorkspaceMetrics(posts, jobs), {
    published: 2,
    scheduled: 1,
    publishingNow: 1,
    needsAttention: 2,
  });
});

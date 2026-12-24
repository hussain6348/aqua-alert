import { sqliteTable, integer, text, real } from 'drizzle-orm/sqlite-core';

export const storefrontSettings = sqliteTable('storefront_settings', {
  id: integer('id').primaryKey(),
  primaryColor: text('primary_color').notNull().default('#0ea5e9'),
  bgColor: text('bg_color').notNull().default('#0f172a'),
  textColor: text('text_color').notNull().default('#ffffff'),
  spiceColor: text('spice_color').notNull().default('#ea580c'),
  fontPreset: text('font_preset').notNull().default('editorial-luxe'),
});

export const alerts = sqliteTable('alerts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  zone: text('zone').notNull(),
  category: text('category').notNull().default('outage'),
  severity: text('severity').notNull().default('warning'),
  status: text('status').notNull().default('active'),
  description: text('description').notNull(),
  outageStart: text('outage_start'),
  estimatedRestoration: text('estimated_restoration'),
  restorationProgress: integer('restoration_progress').notNull().default(0),
  lat: real('lat'),
  lng: real('lng'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const communityReports = sqliteTable('community_reports', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  zone: text('zone').notNull(),
  category: text('category').notNull().default('leak'),
  severity: text('severity').notNull().default('warning'),
  description: text('description').notNull(),
  reporterName: text('reporter_name'),
  reporterContact: text('reporter_contact'),
  photoUrl: text('photo_url'),
  lat: real('lat'),
  lng: real('lng'),
  status: text('status').notNull().default('open'),
  claimedBy: text('claimed_by'),
  claimedContact: text('claimed_contact'),
  claimedAt: text('claimed_at'),
  createdAt: text('created_at').notNull(),
});

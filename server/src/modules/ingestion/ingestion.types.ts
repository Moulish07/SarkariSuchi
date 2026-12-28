/**
 * Future Automated Notification Ingestion Contract.
 *
 * Design rules:
 * 1. Only integrate official RSS feeds, authorized public APIs, or permitted official portals.
 * 2. Never scrape sites in violation of Terms of Service or bypass access controls/CAPTCHAs.
 * 3. Every ingested candidate MUST land with `verification_status = 'pending_review'` and
 *    `is_published = FALSE`. An authorized administrator verifies and publishes it manually.
 * 4. Deduplicate against `jobs.external_dedupe_key` and `(organization_id, LOWER(notification_number))`.
 */
export interface CandidateNotification {
  externalDedupeKey: string;
  organizationSlug: string;
  title: string;
  notificationNumber?: string;
  sourceUrl: string;
  officialNotificationUrl?: string;
  advertisementDate?: string;
  applicationEndDate?: string;
  rawSummary?: string;
}

export interface NotificationSourceAdapter {
  readonly sourceType: 'official_rss' | 'public_api' | 'official_portal';
  readonly sourceUrl: string;
  fetchCandidates(): Promise<CandidateNotification[]>;
}

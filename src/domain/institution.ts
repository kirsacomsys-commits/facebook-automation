/**
 * Typed, client-side contracts for institutional structure records.
 * Firestore writes remain disabled until these contracts are paired with
 * matching Security Rules and emulator-tested role/campus authorization.
 */

export type RecordStatus = 'active' | 'inactive' | 'pending' | 'archived';

export type CampusDomain =
  | 'school'
  | 'college'
  | 'university'
  | 'training'
  | 'vocational'
  | 'professional'
  | 'online'
  | 'other';

export interface CampusTrack {
  id: string;
  name: string;
  level?: string;
  status: RecordStatus;
}

export interface CampusRecord {
  id: string;
  orgId: string;
  name: string;
  code: string;
  status: RecordStatus;
  domains: CampusDomain[];
  tracks: CampusTrack[];
  timezone: string;
  city?: string;
  country?: string;
  primaryDomain?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type PartnerCategory =
  | 'strategic'
  | 'education'
  | 'vendor'
  | 'employer'
  | 'technology'
  | 'certification'
  | 'industry'
  | 'welfare'
  | 'other';

export interface PartnerRecord {
  id: string;
  orgId: string;
  name: string;
  code: string;
  category: PartnerCategory;
  status: RecordStatus;
  website?: string;
  country?: string;
  city?: string;
  contactName?: string;
  contactEmail?: string;
  linkedCampusIds: string[];
  agreementStatus?: 'none' | 'draft' | 'active' | 'expired' | 'terminated';
  createdAt?: string;
  updatedAt?: string;
}

const allowedStatuses = new Set<RecordStatus>(['active', 'inactive', 'pending', 'archived']);
const allowedDomains = new Set<CampusDomain>([
  'school', 'college', 'university', 'training', 'vocational',
  'professional', 'online', 'other'
]);
const allowedPartnerCategories = new Set<PartnerCategory>([
  'strategic', 'education', 'vendor', 'employer', 'technology',
  'certification', 'industry', 'welfare', 'other'
]);

export function safeRecordText(value: unknown, maxLength = 160): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export function isCampusRecord(value: unknown, id: string, orgId: string): value is CampusRecord {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return row.orgId === orgId
    && safeRecordText(row.name).length > 0
    && safeRecordText(row.code, 40).length > 0
    && allowedStatuses.has(row.status as RecordStatus)
    && Array.isArray(row.domains)
    && row.domains.every((domain) => allowedDomains.has(domain as CampusDomain))
    && Array.isArray(row.tracks)
    && typeof row.timezone === 'string'
    && id.length > 0;
}

export function isPartnerRecord(value: unknown, id: string, orgId: string): value is PartnerRecord {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return row.orgId === orgId
    && safeRecordText(row.name).length > 0
    && safeRecordText(row.code, 40).length > 0
    && allowedStatuses.has(row.status as RecordStatus)
    && allowedPartnerCategories.has(row.category as PartnerCategory)
    && Array.isArray(row.linkedCampusIds)
    && row.linkedCampusIds.every((campusId) => typeof campusId === 'string')
    && id.length > 0;
}

export type PortalStatus = 'UP' | 'DEGRADED' | 'DOWN' | 'RECOVERED';

export type PortalCategory = 'CENTRAL' | 'RAILWAY' | 'STATE_PSC' | 'BANKING' | 'ENTRANCE';

export type UserRole = 'USER' | 'STUDENT' | 'CYBER_CAFE_OP' | 'ADMIN';

export type ReservationCategory = 'GEN' | 'OBC' | 'SC' | 'ST' | 'EWS';

export type NotificationChannel = 'WEB_PUSH' | 'EMAIL' | 'TELEGRAM';

export type ValidatorDocType = 'PHOTO' | 'SIGNATURE' | 'PDF_CERTIFICATE';

export interface PortalStatusSnapshot {
  portalId: string;
  portalName: string;
  status: PortalStatus;
  latencyMs: number;
  sslDaysLeft: number;
  lastCheckedAt: string; // ISO-8601 timestamp
  linkedExamIds: string[];
  recentLatencies: number[]; // Up to ~60 recent probe latencies in ms (0 or negative = timeout)
  portalUrl?: string;
  category?: PortalCategory;
  uptime24h?: number; // percentage e.g. 99.4
  region?: string;
  statusNote?: string;
}

export type AgeRelaxationCategory =
  | 'UR'
  | 'EWS'
  | 'OBC_NCL'
  | 'SC'
  | 'ST'
  | 'PWBD_UR'
  | 'PWBD_OBC'
  | 'PWBD_SC_ST'
  | 'EX_SERVICEMEN'
  | 'STATE_GOVT_EMP'
  | (string & {});

export interface AgeRelaxationEntry {
  category: AgeRelaxationCategory;
  years: number;
  note?: string;
}

export interface EligibilityConfig {
  minAge: number;
  maxAge: number;
  relaxation: Record<string, number> | AgeRelaxationEntry[];
  degrees: string[];
  domicile: string;
  ageCutoffDate?: string; // ISO date e.g. "2027-01-01"
  additionalNotes?: string[];
}

export interface DocumentSpecItem {
  docType: 'PHOTO' | 'SIGNATURE' | 'LEFT_THUMB' | 'HANDWRITTEN_DECLARATION' | 'ID_PROOF' | 'CERTIFICATE';
  label: string;
  formats: string[]; // e.g. ['JPG', 'JPEG']
  minSizeKb: number;
  maxSizeKb: number;
  dimensions: string; // e.g. "3.5 cm x 4.5 cm (200 x 230 px)"
  dpi?: string;
  rules: string[];
}

export interface ApplicationFeeRow {
  category: string;
  amountInr: number;
  note?: string;
}

export interface ExamSummary {
  id: string;
  slug: string;
  portalId: string;
  title: string;
  eligibilityCfg: EligibilityConfig;
  correctionOpen: boolean;
  deadlineAt: string; // ISO-8601 timestamp
  documentSpecs: DocumentSpecItem[];
  organization?: string;
  portalName?: string;
  category?: PortalCategory;
  advtNo?: string;
  vacancies?: number;
  correctionEndsAt?: string;
  officialUrl?: string;
}

export interface ExamDetail extends ExamSummary {
  summary?: string;
  examDateTentative?: string;
  applicationStartAt?: string;
  applicationFees?: ApplicationFeeRow[];
  selectionStages?: string[];
  importantInstructions?: string[];
  lastUpdatedAt?: string;
}

export type PortalHealthEventType =
  | 'PORTAL_STATUS_CHANGED'
  | 'PORTAL_HEARTBEAT'
  | 'PORTAL_RECOVERED'
  | 'PORTAL_OUTAGE_DETECTED'
  | 'PORTAL_SSL_EXPIRING';

export interface PortalHealthEvent {
  eventId: string;
  eventType: PortalHealthEventType;
  occurredAt: string; // ISO-8601 timestamp
  payload: PortalStatusSnapshot;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  mobileNumber?: string | null;
  role: UserRole;
  emailVerified?: boolean;
}

export interface AuthTokenResponse {
  accessToken: string;
  expiresInSeconds?: number;
  user?: AuthUser;
}

export interface RegisterRequest {
  name: string;
  email: string;
  mobileNumber?: string;
  password: string;
  confirmPassword: string;
  role: Extract<UserRole, 'USER' | 'STUDENT' | 'CYBER_CAFE_OP'>;
}

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface StudentProfile {
  userId: string;
  fullName: string;
  email: string;
  mobileNumber?: string | null;
  role: UserRole;
  emailVerified?: boolean;
  dob: string; // YYYY-MM-DD
  category: ReservationCategory;
  highestDegree: string;
  domicileState: string;
  channels: NotificationChannel[];
  updatedAt?: string;
}

export type ProfileUpdateRequest = Omit<
  StudentProfile,
  'userId' | 'email' | 'role' | 'emailVerified' | 'updatedAt'
>;

export type EligibilityCriterionStatus = 'MATCH' | 'MISMATCH' | 'INFO';

export interface EligibilityExplanationChip {
  label: string;
  status: EligibilityCriterionStatus;
  detail?: string;
}

export interface ExamEligibilityMatch {
  exam: ExamSummary;
  eligible: boolean;
  candidateAgeYears: number | null;
  effectiveMaxAge: number;
  relaxationYears: number;
  chips: EligibilityExplanationChip[];
}

export interface ExamSubscription {
  examId: string;
  channels: NotificationChannel[];
  subscribedAt: string;
}

export interface SubscriptionToggleRequest {
  examId: string;
  subscribed: boolean;
  channels: NotificationChannel[];
}

export interface DocumentTargetSpec {
  docType: ValidatorDocType;
  label: string;
  width: number;
  height: number;
  minKb: number;
  maxKb: number;
  dpi: number;
  aspectRatio: number; // width / height
  aspectRatioLabel: string; // e.g. "7:9"
  allowedMimeTypes: string[];
  maxUploadBytes: number;
  notes: string[];
}

export interface CropRect {
  /** Normalized 0..1 coordinates relative to natural image dimensions */
  x: number;
  y: number;
  width: number;
  height: number;
}

export type DocJobStatus = 'UPLOADING' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface DocFileMetrics {
  sizeKb: number;
  width: number;
  height: number;
  dpi: number;
  mimeType: string;
  previewUrl?: string;
}

export interface DocValidationJob {
  jobId: string;
  examSlug: string;
  docType: ValidatorDocType;
  status: DocJobStatus;
  progress: number; // 0..100
  originalFileName: string;
  before: DocFileMetrics;
  after?: DocFileMetrics;
  downloadUrl?: string;
  downloadExpiresAt?: string;
  failureReason?: string;
  createdAt: string;
  completedAt?: string;
}

export interface DocValidationEvent {
  eventId: string;
  eventType: 'doc.validation.completed' | 'doc.validation.failed' | 'doc.validation.progress';
  occurredAt: string;
  payload: DocValidationJob;
}

export interface BatchCandidateItem {
  batchItemId: string;
  candidateLabel: string;
  examSlug: string;
  examTitle: string;
  docType: ValidatorDocType;
  fileName: string;
  file: File | null;
  status: DocJobStatus | 'READY';
  progress: number;
  jobId?: string;
  before?: DocFileMetrics;
  after?: DocFileMetrics;
  downloadUrl?: string;
  downloadExpiresAt?: string;
  failureReason?: string;
  createdAt: string;
}

export interface DlqMessage {
  messageId: string;
  topic: 'exam.alert.dlq';
  partition: number;
  offset: number;
  key?: string;
  errorReason: string;
  attemptCount: number;
  failedAt: string;
  replayedAt?: string;
  payload: Record<string, unknown>;
}

export interface PortalAdminConfig {
  portalId: string;
  portalName: string;
  status: PortalStatus;
  monitoringEnabled: boolean;
  maintenanceNote?: string;
  lastCheckedAt: string;
  updatedAt: string;
}

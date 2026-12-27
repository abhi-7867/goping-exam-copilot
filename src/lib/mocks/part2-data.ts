import type {
  DlqMessage,
  DocumentTargetSpec,
  ExamSubscription,
  PortalAdminConfig,
  StudentProfile,
  ValidatorDocType,
} from '@/types';
import { MOCK_PORTALS } from './data';

export const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi (NCT)',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export const HIGHEST_DEGREE_OPTIONS = [
  { value: '10TH', label: '10th Pass (Matriculation)' },
  { value: '12TH', label: '12th Pass (Intermediate / 10+2)' },
  { value: 'DIPLOMA', label: '3-Year Engineering Diploma' },
  { value: 'GRADUATE_ANY', label: 'Bachelor’s Degree (Any Discipline)' },
  { value: 'BTECH', label: 'B.E. / B.Tech (Engineering)' },
  { value: 'BSC_MATH_STATS', label: 'B.Sc (Maths / Physics / Chemistry / Stats)' },
  { value: 'POST_GRADUATE', label: 'Master’s / Post Graduate Degree' },
] as const;

export const DEFAULT_MOCK_PROFILE: StudentProfile = {
  userId: 'mock-student-1',
  fullName: 'Aarav Verma',
  email: 'aarav.verma@goping.in',
  role: 'STUDENT',
  dob: '1999-06-15',
  category: 'OBC',
  highestDegree: 'GRADUATE_ANY',
  domicileState: 'Uttar Pradesh',
  channels: ['WEB_PUSH', 'EMAIL'],
  updatedAt: '2026-12-21T10:30:00+05:30',
};

export const INITIAL_MOCK_SUBSCRIPTIONS: ExamSubscription[] = [
  {
    examId: 'exam-ssc-cgl-2026',
    channels: ['WEB_PUSH', 'EMAIL'],
    subscribedAt: '2026-12-18T14:20:00+05:30',
  },
  {
    examId: 'exam-uppsc-pcs-2026',
    channels: ['WEB_PUSH', 'TELEGRAM'],
    subscribedAt: '2026-12-20T09:10:00+05:30',
  },
];

export const DEFAULT_DOC_TARGET_SPECS: Record<ValidatorDocType, DocumentTargetSpec> = {
  PHOTO: {
    docType: 'PHOTO',
    label: 'Passport Photograph',
    width: 200,
    height: 230,
    minKb: 20,
    maxKb: 50,
    dpi: 200,
    aspectRatio: 200 / 230,
    aspectRatioLabel: '20:23 (3.5 × 4.5 cm)',
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxUploadBytes: 3 * 1024 * 1024, // 3 MB client cap
    notes: [
      'Plain light background, no caps, tinted glasses, or filters.',
      'Backend performs magic-byte MIME verification regardless of file extension.',
    ],
  },
  SIGNATURE: {
    docType: 'SIGNATURE',
    label: 'Candidate Signature',
    width: 280,
    height: 120,
    minKb: 10,
    maxKb: 20,
    dpi: 200,
    aspectRatio: 280 / 120,
    aspectRatioLabel: '7:3 (4.0 × 2.0 cm)',
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxUploadBytes: 2 * 1024 * 1024, // 2 MB client cap
    notes: [
      'Sign horizontally on white unlined paper in black or dark blue ink.',
      'Avoid ALL CAPITAL letters for SSC, RRB, and IBPS uploads.',
    ],
  },
  PDF_CERTIFICATE: {
    docType: 'PDF_CERTIFICATE',
    label: 'PDF Certificate (Caste / Degree / ID)',
    width: 1240,
    height: 1754,
    minKb: 50,
    maxKb: 400,
    dpi: 150,
    aspectRatio: 1240 / 1754,
    aspectRatioLabel: 'A4 Portrait',
    allowedMimeTypes: ['application/pdf'],
    maxUploadBytes: 5 * 1024 * 1024, // 5 MB client cap
    notes: [
      'Ensure seal, serial number, and issuing authority text are legible.',
      'Password-protected PDFs are rejected by backend magic-byte & structure scan.',
    ],
  },
};

export function getExamSpecificTargetSpec(
  examSlug: string,
  docType: ValidatorDocType,
): DocumentTargetSpec {
  const base = { ...DEFAULT_DOC_TARGET_SPECS[docType] };

  if (docType === 'PHOTO') {
    if (examSlug.startsWith('rrb-')) {
      return {
        ...base,
        width: 320,
        height: 410,
        minKb: 30,
        maxKb: 70,
        dpi: 100,
        aspectRatio: 320 / 410,
        aspectRatioLabel: '35:45 mm',
      };
    }
    if (examSlug.startsWith('upsc-')) {
      return {
        ...base,
        width: 500,
        height: 500,
        minKb: 20,
        maxKb: 300,
        dpi: 200,
        aspectRatio: 1,
        aspectRatioLabel: '1:1 Square',
        notes: [
          'Name and photo capture date must be printed clearly at bottom.',
          ...base.notes,
        ],
      };
    }
    if (examSlug.startsWith('uppsc-')) {
      return {
        ...base,
        width: 350,
        height: 600,
        minKb: 20,
        maxKb: 50,
        dpi: 200,
        aspectRatio: 350 / 600,
        aspectRatioLabel: '3.5:6 cm Composite',
        notes: [
          'UPPSC requires Photo stacked above Signature in a single image.',
          ...base.notes,
        ],
      };
    }
  }

  if (docType === 'SIGNATURE' && examSlug.startsWith('rrb-')) {
    return {
      ...base,
      width: 300,
      height: 120,
      minKb: 30,
      maxKb: 70,
      dpi: 100,
      aspectRatio: 300 / 120,
      aspectRatioLabel: '5:2 (50 × 20 mm)',
    };
  }

  if (docType === 'SIGNATURE' && examSlug.startsWith('nta-')) {
    return {
      ...base,
      width: 280,
      height: 120,
      minKb: 4,
      maxKb: 30,
      dpi: 150,
      aspectRatio: 280 / 120,
      aspectRatioLabel: '7:3 (3.5 × 1.5 cm)',
    };
  }

  return base;
}

export const INITIAL_MOCK_DLQ: DlqMessage[] = [
  {
    messageId: 'dlq-msg-90142',
    topic: 'exam.alert.dlq',
    partition: 1,
    offset: 48291,
    key: 'exam-uppsc-pcs-2026:user-7741',
    errorReason: 'TELEGRAM_BOT_API_429: Too Many Requests after 5 retries (retry_after=18s)',
    attemptCount: 5,
    failedAt: '2026-12-22T18:52:11+05:30',
    payload: {
      eventId: 'evt-alert-77419',
      examId: 'exam-uppsc-pcs-2026',
      channel: 'TELEGRAM',
      template: 'PORTAL_OUTAGE_ALERT',
      recipientRef: 'tg_hash_98f2a1',
      portalId: 'uppsc-up',
      status: 'DOWN',
      enqueuedAt: '2026-12-22T18:48:00+05:30',
    },
  },
  {
    messageId: 'dlq-msg-90143',
    topic: 'exam.alert.dlq',
    partition: 0,
    offset: 39104,
    key: 'exam-ssc-cgl-2026:user-3108',
    errorReason: 'WEB_PUSH_410_GONE: Subscription endpoint expired or revoked by browser',
    attemptCount: 3,
    failedAt: '2026-12-22T18:34:40+05:30',
    payload: {
      eventId: 'evt-alert-77308',
      examId: 'exam-ssc-cgl-2026',
      channel: 'WEB_PUSH',
      template: 'CORRECTION_WINDOW_REMINDER',
      recipientRef: 'wp_hash_4c10bd',
      deadlineAt: '2026-12-25T23:00:00+05:30',
    },
  },
  {
    messageId: 'dlq-msg-90144',
    topic: 'exam.alert.dlq',
    partition: 2,
    offset: 51002,
    key: 'exam-ibps-po-2026:user-5520',
    errorReason: 'SMTP_CONNECTION_TIMEOUT: Relay mail-ap-south-1 timed out after 10000ms',
    attemptCount: 5,
    failedAt: '2026-12-22T17:58:03+05:30',
    payload: {
      eventId: 'evt-alert-77112',
      examId: 'exam-ibps-po-2026',
      channel: 'EMAIL',
      template: 'PORTAL_RECOVERED',
      recipientRef: 'em_hash_7e82cd',
      portalId: 'ibps-online',
      recoveryLatencyMs: 362,
    },
  },
];

export const INITIAL_MOCK_ADMIN_PORTALS: PortalAdminConfig[] = MOCK_PORTALS.map((p) => ({
  portalId: p.portalId,
  portalName: p.portalName,
  status: p.status,
  monitoringEnabled: p.portalId !== 'nta-exams' ? true : true,
  maintenanceNote:
    p.portalId === 'uppsc-up'
      ? 'Investigating repeated 504 timeouts from Delhi edge node.'
      : undefined,
  lastCheckedAt: p.lastCheckedAt,
  updatedAt: p.lastCheckedAt,
}));

export type DeadlineBucket = 'expired' | 'due_3' | 'due_7' | 'due_15' | 'open_later' | 'tba';

export interface OrganizationRef {
  name: string;
  shortName: string;
  slug: string;
}

export interface CategoryRef {
  name: string;
  slug: string;
}

export interface JobSummary {
  id: string;
  slug: string;
  title: string;
  organization: OrganizationRef;
  category: CategoryRef;
  state: string;
  employmentType?: string;
  totalVacancies: number | null;
  vacancyLabel: string | null;
  qualificationSummary: string;
  applicationStartDate: string | null;
  applicationStartDateFormatted: string | null;
  applicationEndDate: string | null;
  applicationEndDateFormatted: string | null;
  publicationDateFormatted: string | null;
  lastVerifiedFormatted: string | null;
  daysRemaining: number | null;
  deadlineBucket: DeadlineBucket;
  status: string;
  verificationStatus: string;
  isSampleData: boolean;
}

export interface AdmitCardSummary {
  id: string;
  slug: string;
  examName: string;
  organizationShort: string;
  organizationName: string;
  releaseDate: string | null;
  releaseDateFormatted: string | null;
  examDate: string | null;
  examDateFormatted: string | null;
  downloadUrl: string | null;
  status: string;
  isSampleData: boolean;
}

export interface ResultSummary {
  id: string;
  slug: string;
  examName: string;
  organizationShort: string;
  organizationName: string;
  resultDate: string | null;
  resultDateFormatted: string | null;
  resultStatus: string;
  resultUrl: string | null;
  isSampleData: boolean;
}

export interface CategorySummary {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  activeJobsCount: number;
}

export interface UpcomingExamSummary {
  id: string;
  title: string;
  eventType: string;
  eventDate: string;
  eventDateFormatted: string | null;
  applicationStatus: string | null;
  officialUrl: string | null;
  organizationShort: string | null;
  organizationName: string | null;
  isSampleData: boolean;
}

export interface AnnouncementSummary {
  id: string;
  slug: string;
  title: string;
  summary: string;
  priority: 'normal' | 'important' | 'urgent';
  officialUrl: string | null;
  publishedAtFormatted: string | null;
  organizationShort: string | null;
  isSampleData: boolean;
}

export interface HomepagePayload {
  generatedAtIST: string;
  hasSampleData: boolean;
  stats: {
    activeJobs: number;
    upcomingJobs: number;
    totalOpenVacancies: number;
  };
  latestJobs: JobSummary[];
  deadlines: {
    dueWithin3Days: JobSummary[];
    dueWithin7Days: JobSummary[];
    dueWithin15Days: JobSummary[];
    expired: JobSummary[];
  };
  latestAdmitCards: AdmitCardSummary[];
  latestResults: ResultSummary[];
  popularCategories: CategorySummary[];
  upcomingExams: UpcomingExamSummary[];
  announcements: AnnouncementSummary[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

export interface TaxonomyCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  isPopular: boolean;
  activeJobsCount: number;
}

export interface TaxonomyOrganization {
  id: number;
  name: string;
  shortName: string;
  slug: string;
  orgType: string;
  state: string | null;
  officialWebsite: string | null;
}

export interface TaxonomyQualification {
  id: number;
  name: string;
  slug: string;
}

export interface ImportantDateItem {
  id: string;
  label: string;
  dateValue: string | null;
  dateDisplay: string;
}

export interface VacancyBreakdownItem {
  post?: string;
  category?: string;
  vacancies?: number | string;
  ur?: number | string;
  obc?: number | string;
  ews?: number | string;
  sc?: number | string;
  st?: number | string;
  total?: number | string;
}

export interface JobDetail {
  id: string;
  slug: string;
  title: string;
  notificationNumber: string | null;
  organization: {
    name: string;
    shortName: string;
    slug: string;
    officialWebsite: string | null;
    orgType: string;
  };
  category: CategoryRef;
  state: string;
  employmentType: string;
  totalVacancies: number | null;
  vacancyLabel: string | null;
  qualificationSummary: string;
  qualifications: Array<{ name: string; slug: string }>;
  ageLimitSummary: string | null;
  ageMin: number | null;
  ageMax: number | null;
  ageRelaxationDetails: string | null;
  applicationFeeSummary: string | null;
  selectionProcess: string | null;
  salaryPayScale: string | null;
  applicationProcedure: string | null;
  requiredDocuments: string | null;
  vacancyDistribution: VacancyBreakdownItem[];
  advertisementDate: string | null;
  advertisementDateFormatted: string | null;
  applicationStartDate: string | null;
  applicationStartDateFormatted: string | null;
  applicationEndDate: string | null;
  applicationEndDateFormatted: string | null;
  examDateText: string | null;
  importantDates: ImportantDateItem[];
  officialNotificationUrl: string | null;
  officialApplicationUrl: string | null;
  sourceUrl: string;
  publicationDate: string | null;
  publicationDateFormatted: string | null;
  lastVerifiedAt: string | null;
  lastVerifiedFormatted: string | null;
  updatedAt: string;
  verificationStatus: string;
  daysRemaining: number | null;
  deadlineBucket: DeadlineBucket;
  status: string;
  isSampleData: boolean;
  relatedJobs: JobSummary[];
}

export interface AdmitCardItem {
  id: string;
  slug: string;
  examName: string;
  organization: OrganizationRef;
  category: CategoryRef | null;
  jobSlug: string | null;
  releaseDate: string | null;
  releaseDateFormatted: string | null;
  examDate: string | null;
  examDateFormatted: string | null;
  daysUntilExam: number | null;
  downloadUrl: string | null;
  sourceUrl: string;
  status: string;
  verificationStatus: string;
  lastVerifiedFormatted: string | null;
  isSampleData: boolean;
}

export interface ResultItem {
  id: string;
  slug: string;
  examName: string;
  organization: OrganizationRef;
  category: CategoryRef | null;
  jobSlug: string | null;
  resultDate: string | null;
  resultDateFormatted: string | null;
  resultStatus: string;
  resultUrl: string | null;
  sourceUrl: string;
  verificationStatus: string;
  lastVerifiedFormatted: string | null;
  isSampleData: boolean;
}

export interface AnswerKeyItem {
  id: string;
  slug: string;
  examName: string;
  organization: OrganizationRef;
  category: CategoryRef | null;
  jobSlug: string | null;
  publicationDate: string | null;
  publicationDateFormatted: string | null;
  objectionDeadline: string | null;
  objectionDeadlineFormatted: string | null;
  objectionDaysRemaining: number | null;
  answerKeyUrl: string | null;
  sourceUrl: string;
  status: string;
  verificationStatus: string;
  lastVerifiedFormatted: string | null;
  isSampleData: boolean;
}

export interface AuthUser {
  id: string;
  principalType: 'user' | 'admin';
  role: 'user' | 'editor' | 'admin' | 'super_admin';
  fullName: string;
  email: string;
  preferredState: string | null;
  emailVerified: boolean;
  createdAt?: string;
  savedJobIds: string[];
}

export interface SavedJobItem {
  savedId: string;
  jobId: string;
  slug: string;
  title: string;
  organization: OrganizationRef;
  category: CategoryRef;
  state: string;
  totalVacancies: number | null;
  vacancyLabel: string | null;
  qualificationSummary: string;
  applicationStartDateFormatted: string | null;
  applicationEndDate: string | null;
  applicationEndDateFormatted: string | null;
  daysRemaining: number | null;
  deadlineBucket: DeadlineBucket;
  status: string;
  reminderEnabled: boolean;
  reminderDaysBefore: number;
  notes: string | null;
  savedAtFormatted: string | null;
  isSampleData: boolean;
}

export interface SavedExamItem {
  savedId: string;
  examEventId: string;
  title: string;
  eventType: string;
  eventDate: string | null;
  eventDateFormatted: string | null;
  daysRemaining: number | null;
  applicationStatus: string | null;
  officialUrl: string | null;
  organizationShort: string | null;
  organizationName: string | null;
  reminderEnabled: boolean;
  reminderDaysBefore: number;
  notes: string | null;
  isSampleData: boolean;
}

export interface ReminderItem {
  kind: 'job' | 'exam';
  id: string;
  slug: string | null;
  title: string;
  organizationShort: string;
  targetDateFormatted: string | null;
  daysRemaining: number | null;
  reminderDaysBefore: number;
  deadlineBucket: DeadlineBucket;
}

export interface UserDashboardPayload {
  profile: {
    id: string;
    fullName: string;
    email: string;
    preferredState: string | null;
    createdAtFormatted: string | null;
  } | null;
  summary: {
    savedJobsCount: number;
    savedExamsCount: number;
    upcomingDeadlinesCount: number;
    activeRemindersCount: number;
  };
  savedJobs: SavedJobItem[];
  savedExams: SavedExamItem[];
  upcomingDeadlines: SavedJobItem[];
  reminders: ReminderItem[];
}

export interface CalendarEventItem {
  id: string;
  source: 'exam_event' | 'job_milestone';
  bookmarkable: boolean;
  isSaved: boolean;
  title: string;
  eventType:
    | 'exam_date'
    | 'application_start'
    | 'application_deadline'
    | 'admit_card'
    | 'result_date'
    | 'answer_key'
    | 'other';
  eventDate: string;
  eventDateFormatted: string | null;
  daysRemaining: number | null;
  deadlineBucket: DeadlineBucket;
  applicationStatus: string | null;
  organizationShort: string | null;
  organizationName: string | null;
  categoryName: string | null;
  jobSlug: string | null;
  officialUrl: string | null;
  isSampleData: boolean;
}

export interface CalendarPayload {
  year: number;
  month: number;
  todayIST: string;
  events: CalendarEventItem[];
}

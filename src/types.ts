export type IssueCategory =
  | 'Pothole'
  | 'Flooding'
  | 'Water Leak'
  | 'Sewage'
  | 'Broken Streetlight'
  | 'Illegal Dumping'
  | 'Garbage'
  | 'Broken Traffic Lights'
  | 'Public Hospital'
  | 'Public School'
  | 'Environment'
  | 'Roads'
  | 'Electricity'
  | 'Public Safety'
  | 'Corruption & Graft'
  | 'Bribery & Kickbacks'
  | 'Procurement Fraud'
  | 'Land Grabbing'
  | 'Sexual Assault & GBV'
  | 'Child Abuse & Protection'
  | 'Domestic Violence'
  | 'Human Trafficking'
  | 'Police Brutality & Extortion'
  | 'Other';

export type SensitivityLevel = 
  | 'Standard' // Public board & map
  | 'Corruption_PublicWhistleblower' // Public board, but reporter identity hidden
  | 'Confidential_NonPublic'; // Private non-public, routed directly to authorities

export type UrgencyLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type ComplaintStatus =
  | 'Reported'
  | 'Verified'
  | 'Complaint Generated'
  | 'Sent to Authority'
  | 'Acknowledged'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Closed';

export interface LocationData {
  latitude: number;
  longitude: number;
  county: string;
  constituency: string;
  ward: string;
  town: string;
  address: string;
}

export interface AuthorityInfo {
  id: string;
  name: string;
  department: string;
  county?: string;
  level: 'County' | 'National' | 'Utility';
  email: string;
  phone: string;
  website?: string;
  address?: string;
  responseRatePercent?: number;
  avgResolutionDays?: number;
  verified?: boolean;
}

export interface TimelineEntry {
  id: string;
  status: ComplaintStatus;
  timestamp: string;
  actor: string;
  note: string;
}

export interface CommentEntry {
  id: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string;
  content: string;
  timestamp: string;
  likes: number;
  likedBy: string[];
  photos?: string[];
}

export interface AiAnalysisResult {
  confidenceScore: number;
  detectedIssue: string;
  severityRating: number; // 1 to 10
  urgencyRecommended: UrgencyLevel;
  isDuplicateNearby: boolean;
  duplicateRefNumber?: string;
  moderationPassed: boolean;
  detectedObjects: string[];
  suggestedCategory: IssueCategory;
  summary: string;
}

export interface ResolutionDetails {
  resolvedAt: string;
  resolverNote: string;
  resolutionPhotoUrl: string;
  communityDisputed?: boolean;
  aiVerified?: boolean;
  aiConfidence?: number;
  aiVerificationNote?: string;
}

export interface IssueReport {
  id: string;
  referenceNumber: string;
  title: string;
  description: string;
  category: IssueCategory;
  urgency: UrgencyLevel;
  status: ComplaintStatus;
  photos: string[];
  videoUrl?: string;
  location: LocationData;
  createdAt: string;
  updatedAt: string;
  reporter: {
    id: string;
    name: string;
    username: string;
    isAnonymous: boolean;
    avatarUrl?: string;
  };
  affectedCount: number;
  affectedUserIds: string[];
  views: number;
  authority: AuthorityInfo;
  complaintTextEn: string;
  complaintTextSw: string;
  aiAnalysis: AiAnalysisResult;
  timeline: TimelineEntry[];
  comments: CommentEntry[];
  resolutionDetails?: ResolutionDetails;
  isFlaggedSpam?: boolean;
  sensitivityLevel?: SensitivityLevel;
  isConfidential?: boolean; // If true, hidden from live public board & map
  confidentialTrackingCode?: string; // Secret tracking code for reporter lookup
  targetProtectionAgencies?: string[]; // e.g. ['DCI Gender Desk', 'Childline 116', 'EACC']
}

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  email: string;
  county: string;
  reputationScore?: number;
  reportsSubmitted?: number;
  reportsResolved?: number;
  commentsMade?: number;
  bookmarkedReportIds?: string[];
  isGuest?: boolean;
  avatarUrl?: string;
  joinedDate?: string;
  emailVerified?: boolean;
  isSuspended?: boolean;
  suspensionReason?: string;
}

export interface FilterOptions {
  searchQuery: string;
  county: string;
  category: string;
  status: string;
  urgency: string;
  sortBy: 'recent' | 'trending' | 'severity' | 'most_affected';
}

export interface AnalyticsStats {
  totalReports: number;
  reportsSent: number;
  reportsResolved: number;
  countiesCovered: number;
  activeUsers: number;
  avgResolutionDays: number;
  resolutionRatePercent: number;
  topCounties: { county: string; count: number }[];
  categoryBreakdown: { category: string; count: number }[];
  authorityRankings: { name: string; totalHandled: number; avgDays: number; responseRate: number }[];
}

export interface AiChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  relatedReportId?: string;
}

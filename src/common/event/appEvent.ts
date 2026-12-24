export enum AppEventName {
  UserRegistered = 'user.registered',
  StaffCreated = 'staff.created',
  UserPasswordChanged = 'user.passwordChanged',
  UserSuspended = 'user.suspended',
  UserReactivated = 'user.reactivated',

  CourseSubmitted = 'course.submitted',
  CourseApproved = 'course.approved',
  CourseChangesRequested = 'course.changesRequested',
  CourseRejected = 'course.rejected',
  CourseUnpublished = 'course.unpublished',
  CourseDeleted = 'course.deleted',
  CourseCompleted = 'course.completed',
  CourseRevisionSubmitted = 'courseRevision.submitted',
  CourseRevisionApproved = 'courseRevision.approved',
  CourseRevisionChangesRequested = 'courseRevision.changesRequested',
  CourseRevisionRejected = 'courseRevision.rejected',

  EnrollmentCreated = 'enrollment.created',
  EnrollmentCancelled = 'enrollment.cancelled',
  LessonAdded = 'lesson.added',
  LiveClassScheduled = 'liveClass.scheduled',
  LiveClassRescheduled = 'liveClass.rescheduled',
  LiveClassCancelled = 'liveClass.cancelled',
  LiveClassRecordingAdded = 'liveClass.recordingAdded',
  LiveClassStartingSoon = 'liveClass.startingSoon',

  CommentAsked = 'comment.asked',
  CommentFollowUp = 'comment.followUp',
  CommentReplied = 'comment.replied',
  CommentRemoved = 'comment.removed',
  ReviewSubmitted = 'review.submitted',
  ReviewApproved = 'review.approved',
  ReviewRejected = 'review.rejected',

  AssignmentPublished = 'assignment.published',
  AssignmentDueDateChanged = 'assignment.dueDateChanged',
  AssignmentSubmitted = 'assignment.submitted',
  AssignmentReturned = 'assignment.returned',
  AssignmentDueSoon = 'assignment.dueSoon',

  ExamPublished = 'exam.published',
  ExamUnlocked = 'exam.unlocked',
  ExamAutoSubmitted = 'exam.autoSubmitted',
  ExamGradingNeeded = 'exam.gradingNeeded',
  ExamOpeningSoon = 'exam.openingSoon',
  ExamClosingSoon = 'exam.closingSoon',
  ExamOverrideGranted = 'examOverride.granted',
  ResultPublished = 'result.published',
  BatchStudentAdded = 'batch.studentAdded',
  BatchTimeChanged = 'batch.timeChanged',

  PenaltySuggested = 'penalty.suggested',
  PenaltyApplied = 'penalty.applied',
  PenaltyRemoved = 'penalty.removed',
  PenaltyDecided = 'penalty.decided',

  CertificateIssued = 'certificate.issued',
  CertificateRevoked = 'certificate.revoked',
  CertificateRestored = 'certificate.restored',

  StudentInactive = 'student.inactive',
}

// Who gets the notification. One event can go to more than one of these.
export type EventRecipients = {
  userIds?: string[];
  studentsOfCourseId?: string;
  studentsOfBatchId?: string;
  includesAdmins?: boolean;
};

// What the text of the notification can mention
export type EventDetails = {
  courseTitle?: string;
  itemTitle?: string;
  personName?: string;
  reason?: string;
  time?: Date;
};

export type AppEvent = {
  name: AppEventName;
  recipients: EventRecipients;
  details: EventDetails;
  // Path on the website
  link: string;
  // A reminder with the same key is sent to a user only once
  reminderKey?: string;
};

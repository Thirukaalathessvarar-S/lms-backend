import { AppEventName, type EventDetails } from '../common/event/appEvent.js';

type NotificationText = {
  title: string;
  createBody: (details: EventDetails) => string;
  hasEmail: boolean;
};

const DEFAULT_COURSE = 'your course';
const DEFAULT_ITEM = 'your work';

const timeFormat = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

function course({ courseTitle }: EventDetails): string {
  return courseTitle ?? DEFAULT_COURSE;
}

function item({ itemTitle }: EventDetails): string {
  return itemTitle ?? DEFAULT_ITEM;
}

function at({ time }: EventDetails): string {
  return time ? ` on ${timeFormat.format(time)} (India time)` : '';
}

function because({ reason }: EventDetails): string {
  return reason ? ` Reason: ${reason}` : '';
}

function inApp(
  title: string,
  createBody: NotificationText['createBody'],
): NotificationText {
  return { title, createBody, hasEmail: false };
}

function withEmail(
  title: string,
  createBody: NotificationText['createBody'],
): NotificationText {
  return { title, createBody, hasEmail: true };
}

export const NOTIFICATION_TEXTS: Record<AppEventName, NotificationText> = {
  [AppEventName.UserRegistered]: withEmail(
    'Welcome',
    ({ personName }) => `Hello ${personName}, your account is ready.`,
  ),
  [AppEventName.StaffCreated]: withEmail(
    'Your staff account is ready',
    ({ personName }) =>
      `Hello ${personName}, a staff account was created for you.`,
  ),
  [AppEventName.UserPasswordChanged]: withEmail(
    'Your password was changed',
    () => 'If this was not you, contact an admin at once.',
  ),
  [AppEventName.UserSuspended]: withEmail(
    'Your account is suspended',
    () => 'You cannot log in now. Contact an admin to learn more.',
  ),
  [AppEventName.UserReactivated]: withEmail(
    'Your account is active again',
    () => 'You can log in again.',
  ),

  [AppEventName.CourseSubmitted]: inApp(
    'Course waiting for review',
    (details) => `${course(details)} was submitted for review.`,
  ),
  [AppEventName.CourseApproved]: inApp(
    'Course approved',
    (details) => `${course(details)} is live now.`,
  ),
  [AppEventName.CourseChangesRequested]: inApp(
    'Changes requested',
    (details) => `${course(details)} needs changes.${because(details)}`,
  ),
  [AppEventName.CourseRejected]: inApp(
    'Course rejected',
    (details) => `${course(details)} was rejected.${because(details)}`,
  ),
  [AppEventName.CourseUnpublished]: withEmail(
    'Course unpublished',
    (details) => `An admin unpublished ${course(details)}.`,
  ),
  [AppEventName.CourseDeleted]: withEmail(
    'Course deleted',
    (details) => `An admin deleted ${course(details)}.`,
  ),
  [AppEventName.CourseCompleted]: inApp(
    'Course completed',
    (details) => `Well done! You completed ${course(details)}.`,
  ),
  [AppEventName.CourseRevisionSubmitted]: inApp(
    'Course changes waiting for review',
    (details) => `Changes to ${course(details)} were submitted for review.`,
  ),
  [AppEventName.CourseRevisionApproved]: inApp(
    'Your changes are live',
    (details) => `Your changes to ${course(details)} were approved.`,
  ),
  [AppEventName.CourseRevisionChangesRequested]: inApp(
    'Changes requested',
    (details) =>
      `Your changes to ${course(details)} need more work.${because(details)}`,
  ),
  [AppEventName.CourseRevisionRejected]: inApp(
    'Your changes were rejected',
    (details) =>
      `Your changes to ${course(details)} were rejected.${because(details)}`,
  ),

  [AppEventName.EnrollmentCreated]: inApp(
    'New enrollment',
    (details) => `${details.personName} joined ${course(details)}.`,
  ),
  [AppEventName.EnrollmentCancelled]: inApp(
    'Enrollment cancelled',
    (details) => `${details.personName} left ${course(details)}.`,
  ),
  [AppEventName.LessonAdded]: inApp(
    'New lesson',
    (details) => `${item(details)} was added to your course.`,
  ),
  [AppEventName.LiveClassScheduled]: withEmail(
    'New live class',
    (details) => `${item(details)} takes place${at(details)}.`,
  ),
  [AppEventName.LiveClassRescheduled]: withEmail(
    'Live class moved',
    (details) => `${item(details)} now takes place${at(details)}.`,
  ),
  [AppEventName.LiveClassCancelled]: withEmail(
    'Live class cancelled',
    (details) => `${item(details)}${at(details)} is cancelled.`,
  ),
  [AppEventName.LiveClassRecordingAdded]: inApp(
    'Recording ready',
    (details) => `You can watch the recording of ${item(details)}.`,
  ),
  [AppEventName.LiveClassStartingSoon]: withEmail(
    'Live class starting soon',
    (details) => `${item(details)} starts${at(details)}.`,
  ),

  [AppEventName.CommentAsked]: inApp(
    'New question',
    (details) => `A student asked a question on ${item(details)}.`,
  ),
  [AppEventName.CommentFollowUp]: inApp(
    'New follow-up question',
    (details) => `A student wrote again on ${item(details)}.`,
  ),
  [AppEventName.CommentReplied]: inApp(
    'Your question was answered',
    (details) => `There is a reply to your question on ${item(details)}.`,
  ),
  [AppEventName.CommentRemoved]: inApp(
    'Your comment was removed',
    (details) => `Your comment on ${item(details)} was removed.`,
  ),
  [AppEventName.ReviewSubmitted]: inApp(
    'Review waiting for approval',
    () => 'A student reviewed a course.',
  ),
  [AppEventName.ReviewApproved]: inApp(
    'Review approved',
    () => 'A course review is live now.',
  ),
  [AppEventName.ReviewRejected]: inApp(
    'Review rejected',
    () => 'Your course review was not approved.',
  ),

  [AppEventName.AssignmentPublished]: inApp(
    'New assignment',
    (details) => `${item(details)} is due${at(details)}.`,
  ),
  [AppEventName.AssignmentDueDateChanged]: withEmail(
    'New due date',
    (details) => `${item(details)} is now due${at(details)}.`,
  ),
  [AppEventName.AssignmentSubmitted]: inApp(
    'Assignment submitted',
    (details) => `A student submitted ${item(details)}.`,
  ),
  [AppEventName.AssignmentReturned]: withEmail(
    'Your assignment is marked',
    (details) => `You can see the marks and feedback for ${item(details)}.`,
  ),
  [AppEventName.AssignmentDueSoon]: withEmail(
    'Assignment due soon',
    (details) => `${item(details)} is due${at(details)}.`,
  ),

  [AppEventName.ExamPublished]: inApp(
    'New exam',
    (details) => `${item(details)} was added to your course.`,
  ),
  [AppEventName.ExamUnlocked]: inApp(
    'Exam unlocked',
    (details) => `You are ready for ${item(details)}.`,
  ),
  [AppEventName.ExamAutoSubmitted]: inApp(
    'Your time was over',
    () => 'Your exam was submitted with the answers you had saved.',
  ),
  [AppEventName.ExamGradingNeeded]: inApp(
    'Exam waiting for you',
    (details) => `A student finished ${item(details)}.`,
  ),
  [AppEventName.ExamOpeningSoon]: withEmail(
    'Your exam opens soon',
    (details) => `${item(details)} opens${at(details)}.`,
  ),
  [AppEventName.ExamClosingSoon]: withEmail(
    'Your exam closes soon',
    (details) => `${item(details)} closes${at(details)}.`,
  ),
  [AppEventName.ExamOverrideGranted]: withEmail(
    'Your exam conditions changed',
    (details) =>
      `You have new conditions for ${item(details)}.${because(details)}`,
  ),
  [AppEventName.ResultPublished]: withEmail(
    'Your result is ready',
    (details) => `You can see your result for ${item(details)}.`,
  ),
  [AppEventName.BatchStudentAdded]: inApp(
    'You are in a batch',
    () => 'You were added to a batch of your course.',
  ),
  [AppEventName.BatchTimeChanged]: withEmail(
    'Exam time for your batch',
    (details) => `${item(details)} opens for your batch${at(details)}.`,
  ),

  [AppEventName.PenaltySuggested]: inApp(
    'Penalty suggested',
    (details) => `A teacher suggested a penalty.${because(details)}`,
  ),
  [AppEventName.PenaltyApplied]: withEmail(
    'Penalty on your answer',
    (details) => `Marks were taken off one of your answers.${because(details)}`,
  ),
  [AppEventName.PenaltyRemoved]: withEmail(
    'Penalty removed',
    () => 'You have your marks back.',
  ),
  [AppEventName.PenaltyDecided]: inApp(
    'Decision on your suggestion',
    () => 'An admin decided on the penalty you suggested.',
  ),

  [AppEventName.CertificateIssued]: withEmail(
    'Your certificate is ready',
    (details) => `You can download your certificate for ${course(details)}.`,
  ),
  [AppEventName.CertificateRevoked]: withEmail(
    'Certificate revoked',
    (details) =>
      `Your certificate for ${course(details)} is no longer valid.${because(details)}`,
  ),
  [AppEventName.CertificateRestored]: withEmail(
    'Certificate restored',
    (details) => `Your certificate for ${course(details)} is valid again.`,
  ),

  [AppEventName.StudentInactive]: withEmail(
    'We miss you',
    (details) => `Continue with ${course(details)} where you stopped.`,
  ),
};

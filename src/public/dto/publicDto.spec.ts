import { Course } from '../../course/entity/course.entity.js';
import { Lesson } from '../../lesson/entity/lesson.entity.js';
import { CourseReview } from '../../review/entity/courseReview.entity.js';
import { User } from '../../user/entity/user.entity.js';
import { LessonPreviewDto } from './lessonPreview.dto.js';
import { PublicCourseDto } from './publicCourse.dto.js';
import { PublicLessonDto } from './publicLesson.dto.js';
import { PublicReviewDto } from './publicReview.dto.js';
import { PublicTeacherDto } from './publicTeacher.dto.js';

const teacher = {
  id: 'teacher-1',
  firstName: 'Ravi',
  lastName: 'Kumar',
  email: 'ravi@example.com',
} as User;
const course = { id: 'course-1', reviewNote: 'secret', teacher } as Course;
const lesson = {
  id: 'lesson-1',
  videoUrl: 'https://video.example.com/1',
  notes: 'secret',
} as Lesson;
const totals = { lessonCount: 2, totalDurationSeconds: 60 };

// These lists are what anyone can read. Add a field here only when everyone may
// see it.
describe('public responses', () => {
  it('shows only these fields of a course and its teacher', () => {
    const response = PublicCourseDto.fromEntity(course, totals);

    expect(Object.keys(response)).toEqual([
      'id',
      'title',
      'slug',
      'description',
      'thumbnailUrl',
      'category',
      'level',
      'price',
      'ratingAverage',
      'ratingCount',
      'publishedAt',
      'lessonCount',
      'totalDurationSeconds',
      'teacher',
    ]);
    expect(Object.keys(response.teacher)).toEqual(['id', 'name', 'avatarUrl']);
  });

  it('shows only these fields of a lesson', () => {
    expect(Object.keys(PublicLessonDto.fromEntity(lesson))).toEqual([
      'id',
      'title',
      'order',
      'type',
      'durationSeconds',
      'isFreePreview',
    ]);
  });

  it('shows only these fields of a preview', () => {
    expect(Object.keys(LessonPreviewDto.fromEntity(lesson))).toEqual([
      'title',
      'videoUrl',
      'durationSeconds',
      'notes',
    ]);
  });

  it('shows only these fields of a teacher', () => {
    expect(Object.keys(PublicTeacherDto.fromEntity(teacher, []))).toEqual([
      'id',
      'name',
      'avatarUrl',
      'courses',
    ]);
  });

  it('shortens the last name of a reviewer', () => {
    const student = { firstName: 'Asha', lastName: 'Rao' } as User;
    const review = { rating: 5, body: 'Good', student } as CourseReview;

    const response = PublicReviewDto.fromEntity(review);

    expect(Object.keys(response)).toEqual([
      'rating',
      'body',
      'createdAt',
      'reviewerName',
    ]);
    expect(response.reviewerName).toBe('Asha R.');
  });
});

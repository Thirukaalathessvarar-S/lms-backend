import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource, In } from 'typeorm';
import { Role } from '../src/common/constants/role.js';
import {
  Course,
  CourseLevel,
  CourseStatus,
} from '../src/course/entity/course.entity.js';
import { Lesson, LessonType } from '../src/lesson/entity/lesson.entity.js';
import {
  CourseReview,
  ReviewStatus,
} from '../src/review/entity/courseReview.entity.js';
import { User } from '../src/user/entity/user.entity.js';
import { createTestApp } from './createTestApp.js';

const runId = Date.now().toString(36);
const SECRETS = ['secret-video', 'secret-notes', 'meet.google.com', '@example'];

describe('Public course pages (e2e)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let teacher: User;
  let student: User;
  let liveCourse: Course;
  let previewLesson: Lesson;
  let lockedLesson: Lesson;
  const courseIds: string[] = [];

  beforeAll(async () => {
    ({ app } = await createTestApp());
    dataSource = app.get(DataSource);
    teacher = await saveUser('teacher', Role.Teacher);
    student = await saveUser('student', Role.Student);
    liveCourse = await saveCourse('live', CourseStatus.Approved);
    previewLesson = await saveLesson(liveCourse, { order: 1 });
    lockedLesson = await saveLesson(liveCourse, {
      order: 2,
      isFreePreview: false,
    });
    await saveLesson(liveCourse, {
      order: 3,
      type: LessonType.Live,
      isFreePreview: false,
      videoUrl: null,
      durationSeconds: null,
      meetingUrl: 'https://meet.google.com/abc',
      startsAt: new Date(),
      durationMinutes: 60,
    });
    await dataSource
      .getRepository(CourseReview)
      .save([
        createReview(student, ReviewStatus.Approved),
        createReview(teacher, ReviewStatus.Pending),
      ]);
  });

  afterAll(async () => {
    const courseId = In(courseIds);
    await dataSource.getRepository(CourseReview).delete({ courseId });
    await dataSource.getRepository(Lesson).delete({ courseId });
    await dataSource.getRepository(Course).delete({ id: courseId });
    await dataSource.getRepository(User).delete([teacher.id, student.id]);
    await app.close();
  });

  function get(path: string) {
    return request(app.getHttpServer()).get(path);
  }

  function saveUser(name: string, role: Role): Promise<User> {
    return dataSource.getRepository(User).save({
      firstName: 'Ravi',
      lastName: 'Kumar',
      email: `${name}.public.${runId}@example.com`,
      passwordHash: 'none',
      role,
    });
  }

  async function saveCourse(
    name: string,
    status: CourseStatus,
    teacherId = teacher.id,
  ): Promise<Course> {
    const course = await dataSource.getRepository(Course).save({
      title: `100% ${name} ${runId}`,
      slug: `${name.replace('_', '-')}-${runId}`,
      description: 'About trading',
      category: `category-${runId}`,
      level: CourseLevel.Beginner,
      price: 0,
      teacherId,
      status,
      reviewNote: 'secret-notes',
      publishedAt: new Date(),
    });
    courseIds.push(course.id);

    return course;
  }

  function saveLesson(
    course: Course,
    changes: Partial<Lesson>,
  ): Promise<Lesson> {
    return dataSource.getRepository(Lesson).save({
      courseId: course.id,
      title: 'Lesson',
      type: LessonType.Video,
      videoUrl: 'https://example.org/secret-video',
      durationSeconds: 100,
      notes: 'secret-notes',
      isFreePreview: true,
      ...changes,
    });
  }

  function createReview(user: User, status: ReviewStatus) {
    return {
      courseId: liveCourse.id,
      studentId: user.id,
      rating: 5,
      body: 'Good',
      status,
    };
  }

  it('finds a live course by its title, filters and slug', async () => {
    const search = encodeURIComponent(`100% live ${runId}`);
    const list = await get(
      `/public/courses?search=${search}&isFree=true&level=beginner&category=category-${runId}`,
    );
    const page = await get(`/public/courses/${liveCourse.slug}`);

    expect(list.body.total).toBe(1);
    expect(list.body.data[0]).toEqual(page.body.data);
    expect(page.body.data).toMatchObject({
      lessonCount: 3,
      totalDurationSeconds: 200,
      teacher: { id: teacher.id, name: 'Ravi Kumar', avatarUrl: null },
    });
    expect(page.headers['cache-control']).toBe('public, max-age=60');
  });

  it('leaves out courses that a filter does not match', async () => {
    const category = `category=category-${runId}`;
    const paid = await get(`/public/courses?${category}&isFree=false`);
    const wildcard = await get(`/public/courses?${category}&search=l_ve`);
    const wrongSort = await get('/public/courses?sort=cheapest');

    expect(paid.body.total).toBe(0);
    expect(wildcard.body.total).toBe(0);
    expect(wrongSort.status).toBe(400);
  });

  it.each(['rating', 'price', 'newest'])('sorts by %s', async (sort) => {
    const response = await get(`/public/courses?sort=${sort}&limit=5`);

    expect(response.status).toBe(200);
  });

  it('lists the categories of live courses', async () => {
    const response = await get('/public/courses/categories');

    expect(response.body.data).toContain(`category-${runId}`);
  });

  it('never shows a link, notes, email or review note', async () => {
    const pages = await Promise.all([
      get(`/public/courses/${liveCourse.slug}`),
      get(`/public/courses/${liveCourse.slug}/lessons`),
      get(`/public/courses/${liveCourse.slug}/reviews`),
      get(`/public/teachers/${teacher.id}`),
    ]);
    const text = JSON.stringify(pages.map((page) => page.body));

    expect(pages.map((page) => page.status)).toEqual([200, 200, 200, 200]);
    expect(pages[1].body.data).toHaveLength(3);
    for (const secret of SECRETS) {
      expect(text).not.toContain(secret);
    }
  });

  it('shows only approved reviews, with a short name', async () => {
    const response = await get(`/public/courses/${liveCourse.slug}/reviews`);

    expect(response.body.total).toBe(1);
    expect(response.body.data[0].reviewerName).toBe('Ravi K.');
  });

  it('opens a free preview, and no other lesson', async () => {
    const preview = await get(`/public/lessons/${previewLesson.id}/preview`);
    const locked = await get(`/public/lessons/${lockedLesson.id}/preview`);

    expect(preview.body.data.videoUrl).toContain('secret-video');
    expect(locked.status).toBe(404);
    expect(locked.headers['cache-control']).toBeUndefined();
  });

  it('does not show an account without a live course', async () => {
    const response = await get(`/public/teachers/${student.id}`);

    expect(response.status).toBe(404);
  });

  it.each([
    CourseStatus.Draft,
    CourseStatus.Pending,
    CourseStatus.Rejected,
    CourseStatus.ChangesRequested,
    CourseStatus.Unpublished,
    'deleted',
  ])('answers 404 everywhere for a %s course', async (state) => {
    const isDeleted = state === 'deleted';
    const status = isDeleted ? CourseStatus.Approved : (state as CourseStatus);
    // The student owns it here, so the teacher page has no other live course
    const course = await saveCourse(state, status, student.id);
    const lesson = await saveLesson(course, { order: 1 });
    if (isDeleted) {
      await dataSource.getRepository(Course).softDelete(course.id);
    }

    const pages = await Promise.all([
      get(`/public/courses/${course.slug}`),
      get(`/public/courses/${course.slug}/lessons`),
      get(`/public/courses/${course.slug}/reviews`),
      get(`/public/lessons/${lesson.id}/preview`),
      get(`/public/teachers/${student.id}`),
    ]);
    const list = await get(`/public/courses?category=category-${runId}`);

    expect(pages.map((page) => page.status)).toEqual([404, 404, 404, 404, 404]);
    expect(list.body.total).toBe(1);
  });
});

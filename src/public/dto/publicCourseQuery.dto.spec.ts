import {
  CourseSort,
  publicCourseQuerySchema,
} from './publicCourseQuery.dto.js';

describe('publicCourseQuerySchema', () => {
  it('reads the filters from the address', async () => {
    const courseQuery = await publicCourseQuerySchema.validate({
      search: ' gold ',
      isFree: 'false',
      sort: 'price',
      skip: '20',
    });

    expect(courseQuery).toEqual({
      search: 'gold',
      isFree: false,
      sort: CourseSort.Price,
      skip: 20,
      limit: 20,
    });
  });

  it('shows the newest first by default', async () => {
    const courseQuery = await publicCourseQuerySchema.validate({});

    expect(courseQuery.sort).toBe(CourseSort.Newest);
    expect(courseQuery.isFree).toBeUndefined();
  });

  it.each([
    { sort: 'cheapest' },
    { level: 'expert' },
    { isFree: 'maybe' },
    { limit: '51' },
    { search: 'a\0b' },
    { category: ['a', 'b'] },
  ])('refuses %j', async (query) => {
    await expect(publicCourseQuerySchema.validate(query)).rejects.toThrow();
  });
});

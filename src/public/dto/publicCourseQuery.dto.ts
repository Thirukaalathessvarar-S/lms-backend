import * as yup from 'yup';
import {
  PageQueryDto,
  pageQuerySchema,
} from '../../common/dto/pageQuery.dto.js';
import { CourseLevel } from '../../course/entity/course.entity.js';

export enum CourseSort {
  Newest = 'newest',
  Rating = 'rating',
  Price = 'price',
}

const MAX_SEARCH_LENGTH = 120;
const MAX_CATEGORY_LENGTH = 50;

export class PublicCourseQueryDto extends PageQueryDto {
  search?: string;
  category?: string;
  level?: CourseLevel;
  isFree?: boolean;
  sort: CourseSort;
}

export const publicCourseQuerySchema: yup.ObjectSchema<PublicCourseQueryDto> =
  pageQuerySchema
    .shape({
      search: textFilter(MAX_SEARCH_LENGTH),
      category: textFilter(MAX_CATEGORY_LENGTH),
      level: yup.string<CourseLevel>().oneOf(Object.values(CourseLevel)),
      isFree: yup.boolean(),
      sort: yup
        .string<CourseSort>()
        .oneOf(Object.values(CourseSort))
        .default(CourseSort.Newest),
    })
    .noUnknown();

function textFilter(maxLength: number) {
  return (
    yup
      .string()
      .trim()
      .max(maxLength)
      // Postgres cannot store or compare this character
      .test(
        'no-null-character',
        ({ path }) => `${path} has a wrong character`,
        (text) => !text?.includes('\0'),
      )
  );
}

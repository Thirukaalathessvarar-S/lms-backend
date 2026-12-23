import * as yup from 'yup';
import { CourseLevel } from '../entity/course.entity.js';
import { courseFields } from './courseFields.js';

export class CreateCourseDto {
  title: string;
  description: string;
  thumbnailUrl?: string;
  category: string;
  level: CourseLevel;
  price: number;
}

export const createCourseSchema: yup.ObjectSchema<CreateCourseDto> = yup
  .object({
    title: courseFields.title.required(),
    description: courseFields.description.required(),
    thumbnailUrl: courseFields.thumbnailUrl,
    category: courseFields.category.required(),
    level: courseFields.level.required(),
    price: courseFields.price.required(),
  })
  .noUnknown();

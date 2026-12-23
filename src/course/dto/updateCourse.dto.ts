import * as yup from 'yup';
import { CourseLevel } from '../entity/course.entity.js';
import { courseFields } from './courseFields.js';

export class UpdateCourseDto {
  title?: string;
  description?: string;
  thumbnailUrl?: string;
  category?: string;
  level?: CourseLevel;
  price?: number;
}

export const updateCourseSchema: yup.ObjectSchema<UpdateCourseDto> = yup
  .object(courseFields)
  .noUnknown();

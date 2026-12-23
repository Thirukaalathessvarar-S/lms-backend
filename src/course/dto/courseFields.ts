import * as yup from 'yup';
import { CourseLevel } from '../entity/course.entity.js';

const MAX_PRICE = 99_999_999.99;
const HAS_AT_MOST_TWO_DECIMALS = /^\d+(\.\d{1,2})?$/;

export const courseFields = {
  // The slug is made from the title, so it needs a letter or number that fits
  // in a link
  title: yup
    .string()
    .trim()
    .min(1)
    .max(120)
    .matches(/[a-z0-9]/i, 'title needs at least one English letter or number'),
  description: yup.string().trim().min(1).max(10_000),
  thumbnailUrl: yup.string().trim().url().max(2048),
  category: yup.string().trim().min(1).max(50),
  level: yup.string<CourseLevel>().oneOf(Object.values(CourseLevel)),
  price: yup
    .number()
    .min(0)
    .max(MAX_PRICE)
    .test(
      'two-decimals',
      'price can have at most two decimals',
      (price) =>
        price === undefined || HAS_AT_MOST_TWO_DECIMALS.test(String(price)),
    ),
};

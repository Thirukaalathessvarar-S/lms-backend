import type { ValueTransformer } from 'typeorm';

// Postgres sends decimal columns as text, to keep their precision
export const nullableNumericTransformer: ValueTransformer = {
  to: (value: number | null) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

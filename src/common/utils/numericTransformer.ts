import type { ValueTransformer } from 'typeorm';

// Postgres sends decimal columns as text, to keep their precision
export const numericTransformer: ValueTransformer = {
  to: (value: number) => value,
  from: (value: string) => Number(value),
};

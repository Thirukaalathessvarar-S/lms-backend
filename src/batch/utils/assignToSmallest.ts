export type BatchSize = { batchId: string; studentCount: number };

// Gives each student to the batch that is the smallest at that moment, which
// keeps the batches as equal as possible
export function assignToSmallest(
  studentIds: string[],
  batchSizes: BatchSize[],
): { studentId: string; batchId: string }[] {
  const sizes = batchSizes.map((batchSize) => ({ ...batchSize }));

  return studentIds.map((studentId) => {
    const smallest = sizes.reduce((best, batchSize) =>
      batchSize.studentCount < best.studentCount ? batchSize : best,
    );
    smallest.studentCount += 1;

    return { studentId, batchId: smallest.batchId };
  });
}

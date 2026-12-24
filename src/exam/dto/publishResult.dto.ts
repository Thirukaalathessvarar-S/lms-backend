export class PublishResultDto {
  publishedCount: number;
  // Attempts that still need marking, a re-run or a decision
  waitingCount: number;
}

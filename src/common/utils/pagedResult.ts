export class PagedResult<Item> {
  readonly hasMore: boolean;

  constructor(
    readonly data: Item[],
    readonly total: number,
    skip: number,
  ) {
    this.hasMore = skip + data.length < total;
  }
}

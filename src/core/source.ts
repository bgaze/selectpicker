/**
 * Data source controller: drives array/function `source.data` and `source.search`
 * providers with pagination and value-keyed de-duplication. The component turns
 * the accumulated items into the model and renders them; this holds fetch state.
 */
import type { Source, SourceCallback, SourceItem, SourceProvider } from './types';

export class SourceController {
  private accumulated: SourceItem[] = [];
  private byValue = new Map<string, SourceItem>();

  mode: 'data' | 'search' = 'data';
  query = '';
  page = 1;
  hasMore = false;
  totalItems = 0;
  loading = false;

  constructor(private readonly source: Source) {}

  /** The items fetched so far (across pages). */
  get items(): SourceItem[] {
    return this.accumulated;
  }

  private provider(): SourceProvider | undefined {
    return this.mode === 'search' ? this.source.search : this.source.data;
  }

  private reset(): void {
    this.accumulated = [];
    this.byValue.clear();
    this.hasMore = false;
  }

  /**
   * Start a fresh load: a plain data load, or a server search when a query is
   * given and `source.search` exists. `done` runs after each page resolves.
   */
  load(query: string, done: () => void): void {
    this.mode = query && this.source.search ? 'search' : 'data';
    this.query = query;
    this.reset();
    this.fetch(this.mode === 'search' ? 0 : 1, done);
  }

  /** Fetch the next page and append it, if the provider reported more. */
  loadMore(done: () => void): void {
    if (!this.hasMore || this.loading) return;
    this.fetch(this.page + 1, done);
  }

  private fetch(page: number, done: () => void): void {
    const provider = this.provider();
    if (!provider) {
      done();
      return;
    }

    this.loading = true;
    const callback: SourceCallback = (data, more = false, total) => {
      this.loading = false;
      this.page = page;
      this.hasMore = more;
      if (typeof total === 'number') this.totalItems = total;
      this.merge(data);
      done();
    };

    if (Array.isArray(provider)) {
      callback(provider, false, provider.length);
    } else {
      provider.call(null, callback, page, this.query);
    }
  }

  private merge(data: SourceItem[]): void {
    for (const item of data) {
      const key = item.value ?? item.text ?? '';
      const existing = this.byValue.get(key);
      if (existing) {
        Object.assign(existing, item);
      } else {
        this.byValue.set(key, item);
        this.accumulated.push(item);
      }
    }
  }
}

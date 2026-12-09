import type { SourceId } from "../systems";

/** One hit from one package source. */
export interface SearchHit {
  source: SourceId;
  id: string;
  name: string;
  version?: string;
  description?: string;
  homepage?: string;
  /** Repology project name, if known (used for merging). */
  project?: string;
}

/** Hits for the same app from several sources, merged into one entry. */
export interface MergedHit {
  name: string;
  /** Catalog app id if the hit matches the curated catalog. */
  app?: string;
  packages: Partial<Record<SourceId, string>>;
  sources: SearchHit[];
  description?: string;
  homepage?: string;
  version?: string;
}

export interface SearchResponse {
  query: string;
  system: string;
  hits: MergedHit[];
  /** Sources that failed (timeout, HTTP error); results of the others are still returned. */
  errors: SourceId[];
}

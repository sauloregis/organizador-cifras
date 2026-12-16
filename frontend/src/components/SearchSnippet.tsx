import type { Snippet } from '../lib/songSearch';

/** Linha da letra onde a busca achou o trecho, com o trecho destacado. */
export function SearchSnippet({ snippet }: { snippet: Snippet }) {
  return (
    <div className="search-snippet small">
      “{snippet.before}
      <mark>{snippet.match}</mark>
      {snippet.after}”
    </div>
  );
}

export type SortOrder = 'asc' | 'desc';

export const DEFAULT_PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;

export function resolveSortToggle<T extends string>(
  currentSortBy: T,
  currentSortOrder: SortOrder,
  clickedColumn: T
): { sortBy: T; sortOrder: SortOrder } {
  if (currentSortBy === clickedColumn) {
    return {
      sortBy: currentSortBy,
      sortOrder: currentSortOrder === 'asc' ? 'desc' : 'asc'
    };
  }

  return {
    sortBy: clickedColumn,
    sortOrder: 'asc'
  };
}

export function formatSortIndicator(
  activeSortBy: string,
  activeSortOrder: SortOrder,
  column: string
): string {
  if (activeSortBy !== column) {
    return '↕';
  }

  return activeSortOrder === 'asc' ? '▲' : '▼';
}

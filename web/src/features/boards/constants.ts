export const NEW_BOARD_TITLE = 'New Board';
export const DEFAULT_VISIBILITY = 'PUBLIC';

export const VISIBILITY_LABELS = {
  PUBLIC: 'Public',
  PRIVATE: 'Private',
} as const;

export const API_ERRORS = {
  FETCH_BOARDS: 'Failed to fetch boards',
  CREATE_BOARD: 'Failed to create board',
  JOIN_BOARD: 'Failed to join board',
} as const;

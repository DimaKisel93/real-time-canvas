import { useState, useRef, useEffect, useCallback } from 'react';
import { api } from '../../../shared/lib/api';
import type { Board, BoardsPage, CreateBoardDto, JoinBoardDto } from '../../../shared/lib/api';
import { API_ERRORS } from '../../../features/boards/constants';

export function useBoards(): {
  boards: Board[];
  loading: boolean;
  error: string | null;
  fetchBoards: () => Promise<void>;
  createBoard: (dto: CreateBoardDto) => Promise<Board>;
  joinBoard: (dto: JoinBoardDto) => Promise<string>;
} {
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const fetchBoards = useCallback(async () => {
    if (!isMounted.current) return;
    setError(null);
    try {
      const response = await api.getBoards();
      const boardList = Array.isArray(response) ? response : (response as BoardsPage).boards || [];
      if (isMounted.current) {
        setBoards(boardList);
      }
    } catch {
      if (isMounted.current) {
        const message = API_ERRORS.FETCH_BOARDS;
        setError(message);
        setBoards([]);
      }
    } finally {
      if (isMounted.current) {
        setLoading(false);
      }
    }
  }, []);

  const createBoard = useCallback(async (dto: CreateBoardDto) => {
    setError(null);
    try {
      const board = await api.createBoard(dto);
      if (isMounted.current) {
        setBoards((prev) => [board, ...prev]);
      }
      return board;
    } catch (err) {
      if (isMounted.current) {
        const message = API_ERRORS.CREATE_BOARD;
        setError(message);
      }
      throw err;
    }
  }, []);

  const joinBoard = useCallback(async (dto: JoinBoardDto) => {
    setError(null);
    try {
      const result = await api.joinBoard(dto);
      return result.boardId;
    } catch (err) {
      if (isMounted.current) {
        const message = API_ERRORS.JOIN_BOARD;
        setError(message);
      }
      throw err;
    }
  }, []);

  return {
    boards,
    loading,
    error,
    fetchBoards,
    createBoard,
    joinBoard,
  };
}
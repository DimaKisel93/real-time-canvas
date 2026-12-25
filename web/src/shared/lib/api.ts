/**
 * API client for the RealTimeCanvas backend.
 * Handles authenticated requests to NestJS API endpoints.
 */

export interface Board {
  id: string;
  title: string;
  visibility: string;
}

export interface BoardsPage {
  boards: Board[];
  total: number;
}

export interface CreateBoardDto {
  title: string;
  visibility?: 'PUBLIC' | 'PRIVATE';
}

export interface JoinBoardDto {
  inviteCode?: string;
}

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

class ApiClient {
  private token: string | null = null;

  setAuthToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('auth_token', token);
    } else {
      localStorage.removeItem('auth_token');
    }
  }

  getAuthToken(): string | null {
    if (!this.token) {
      this.token = localStorage.getItem('auth_token');
    }
    return this.token;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${BASE_URL}${endpoint}`;
    const headers = new Headers({
      'Content-Type': 'application/json',
      ...(this.getAuthToken() ? { Authorization: `Bearer ${this.getAuthToken()}` } : {}),
      ...options.headers,
    });

    const response = await fetch(url, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || `API error: ${response.status}`);
    }

    return data.data || data as unknown as T;
  }

  get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  post<T>(endpoint: string, data: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  put<T, D>(endpoint: string, data: D): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  delete(endpoint: string): Promise<void> {
    return this.request<void>(endpoint, { method: 'DELETE' });
  }

  patch<T, D>(endpoint: string, data: D): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async getBoards(): Promise<BoardsPage> {
    return this.get<BoardsPage>('/boards');
  }

  async createBoard(dto: CreateBoardDto): Promise<Board> {
    return this.post<Board>('/boards', dto);
  }

  async joinBoard(dto: JoinBoardDto): Promise<{ boardId: string }> {
    return this.post<{ boardId: string }>('/boards/join', dto);
  }

  async getBoard(id: string): Promise<Board> {
    return this.get<Board>(`/boards/${id}`);
  }

  async updateBoard(id: string, dto: { title?: string; visibility?: string }): Promise<Board> {
    return this.patch<Board, { title?: string; visibility?: string }>(`/boards/${id}`, dto);
  }

  async deleteBoard(id: string): Promise<void> {
    return this.delete(`/boards/${id}`);
  }

  async getBoardMembers(id: string): Promise<{ members: Array<{ id: string; userId: string; role: string; displayName?: string }> }> {
    return this.get(`/boards/${id}/members`);
  }
}

export const api = new ApiClient();

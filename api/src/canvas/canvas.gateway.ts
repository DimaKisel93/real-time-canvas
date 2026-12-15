import {
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { BoardsService } from '../boards/boards.service.js';
import { ElementsService } from '../elements/elements.service.js';
import { PresenceService } from '../common/presence/presence.service.js';
import { BoardRoomDto } from './dto/board-room.dto.js';
import { WsCreateElementDto } from './dto/ws-create-element.dto.js';
import { WsDeleteElementDto } from './dto/ws-delete-element.dto.js';
import { WsUpdateElementDto } from './dto/ws-update-element.dto.js';
import { WsCursorMoveDto } from './dto/ws-cursor-move.dto.js';
import { WsSelectionDto } from './dto/ws-selection.dto.js';
import { WsTypingDto } from './dto/ws-typing.dto.js';
import { boardRoom, CanvasEvents } from './canvas.events.js';

type SocketData = {
  user: AuthUser;
  boardIds: Set<string>;
};

type AuthedSocket = Socket & { data: SocketData };

const wsValidation = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: true },
});

@WebSocketGateway({
  cors: { origin: true, credentials: true },
  namespace: '/canvas',
})
@UsePipes(wsValidation)
export class CanvasGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(CanvasGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly authService: AuthService,
    private readonly boardsService: BoardsService,
    private readonly elementsService: ElementsService,
    private readonly presenceService: PresenceService,
  ) {}

  afterInit(server: Server) {
    server.use(async (socket, next) => {
      try {
        const token = this.extractToken(socket);
        if (!token) {
          throw new Error('Missing token');
        }

        const user = await this.authService.authenticateToken(token);
        const data = socket.data as SocketData;
        data.user = user;
        data.boardIds = new Set();
        next();
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unauthorized';
        next(new Error(message));
      }
    });
  }

  handleConnection(client: AuthedSocket) {
    const user = client.data.user;
    this.logger.log(`Socket connected: ${user.email} (${client.id})`);
  }

  async handleDisconnect(client: AuthedSocket) {
    const user = client.data?.user;
    const boardIds = client.data?.boardIds;
    if (!user || !boardIds) {
      return;
    }

    for (const boardId of boardIds) {
      await this.presenceService.leave(boardId, user.id);

      const online = await this.presenceService.getOnline(boardId);
      client.to(boardRoom(boardId)).emit(CanvasEvents.PRESENCE_LEFT, {
        boardId,
        user: this.publicUser(user),
      });
      this.server.to(boardRoom(boardId)).emit(CanvasEvents.PRESENCE_LIST, {
        boardId,
        online,
      });
    }

    this.logger.log(`Socket disconnected: ${user.email} (${client.id})`);
  }

  @SubscribeMessage(CanvasEvents.BOARD_JOIN)
  async handleBoardJoin(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: BoardRoomDto,
  ) {
    const user = this.requireUser(client);
    const role = await this.boardsService.assertMember(body.boardId, user.id);
    const elements = await this.elementsService.findAll(body.boardId, user.id);

    await client.join(boardRoom(body.boardId));
    client.data.boardIds.add(body.boardId);

    await this.presenceService.join(body.boardId, user);

    const online = await this.presenceService.getOnline(body.boardId);

    client.to(boardRoom(body.boardId)).emit(CanvasEvents.PRESENCE_JOINED, {
      boardId: body.boardId,
      user: this.publicUser(user),
    });
    this.server.to(boardRoom(body.boardId)).emit(CanvasEvents.PRESENCE_LIST, {
      boardId: body.boardId,
      online,
    });

    return {
      ok: true as const,
      boardId: body.boardId,
      role,
      elements,
      user: this.publicUser(user),
      online,
    };
  }

  @SubscribeMessage(CanvasEvents.BOARD_LEAVE)
  async handleBoardLeave(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: BoardRoomDto,
  ) {
    const user = this.requireUser(client);
    await client.leave(boardRoom(body.boardId));
    client.data.boardIds.delete(body.boardId);

    await this.presenceService.leave(body.boardId, user.id);

    const online = await this.presenceService.getOnline(body.boardId);
    client.to(boardRoom(body.boardId)).emit(CanvasEvents.PRESENCE_LEFT, {
      boardId: body.boardId,
      user: this.publicUser(user),
    });
    this.server.to(boardRoom(body.boardId)).emit(CanvasEvents.PRESENCE_LIST, {
      boardId: body.boardId,
      online,
    });

    return {
      ok: true as const,
      boardId: body.boardId,
    };
  }

  @SubscribeMessage(CanvasEvents.PRESENCE_LIST)
  async handlePresenceList(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: BoardRoomDto,
  ) {
    this.requireUser(client);
    this.assertInBoard(client, body.boardId);

    const online = await this.presenceService.getOnline(body.boardId);
    return { boardId: body.boardId, online };
  }

  @SubscribeMessage(CanvasEvents.CURSOR_MOVE)
  cursorMove(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: WsCursorMoveDto,
  ) {
    const user = this.requireUser(client);
    this.assertInBoard(client, body.boardId);

    const payload = {
      boardId: body.boardId,
      userId: user.id,
      user: {
        id: user.id,
        email: user.email,
        displayName: body.displayName,
      },
      x: body.x,
      y: body.y,
    };

    client.to(boardRoom(body.boardId)).emit(CanvasEvents.CURSOR_MOVE, payload);

    return { ok: true as const };
  }

  @SubscribeMessage(CanvasEvents.SELECTION_ADD)
  selectionAdd(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: WsSelectionDto,
  ) {
    const user = this.requireUser(client);
    this.assertInBoard(client, body.boardId);

    const selections = this.getBoardSelections(body.boardId);
    const current = new Set<string>(selections.get(user.id) ?? []);
    for (const elementId of body.elementIds) {
      current.add(elementId);
    }
    this.setBoardSelections(body.boardId, user.id, current);

    const payload = this.selectionPayload(body.boardId, user, current);
    client
      .to(boardRoom(body.boardId))
      .emit(CanvasEvents.SELECTION_CHANGE, payload);

    return { ok: true as const, ...payload };
  }

  @SubscribeMessage(CanvasEvents.SELECTION_REMOVE)
  selectionRemove(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: WsSelectionDto,
  ) {
    const user = this.requireUser(client);
    this.assertInBoard(client, body.boardId);

    const selections = this.getBoardSelections(body.boardId);
    const current = new Set<string>(selections.get(user.id) ?? []);
    for (const elementId of body.elementIds) {
      current.delete(elementId);
    }
    this.setBoardSelections(body.boardId, user.id, current);

    const payload = this.selectionPayload(body.boardId, user, current);
    client
      .to(boardRoom(body.boardId))
      .emit(CanvasEvents.SELECTION_CHANGE, payload);

    return { ok: true as const, ...payload };
  }

  @SubscribeMessage(CanvasEvents.SELECTION_CLEAR)
  selectionClear(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: BoardRoomDto,
  ) {
    const user = this.requireUser(client);
    this.assertInBoard(client, body.boardId);

    this.setBoardSelections(body.boardId, user.id, new Set<string>());

    const payload = this.selectionPayload(
      body.boardId,
      user,
      new Set<string>(),
    );
    client
      .to(boardRoom(body.boardId))
      .emit(CanvasEvents.SELECTION_CHANGE, payload);

    return { ok: true as const, ...payload };
  }

  @SubscribeMessage(CanvasEvents.TYPING_START)
  typingStart(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: WsTypingDto,
  ) {
    const user = this.requireUser(client);
    this.assertInBoard(client, body.boardId);

    const payload = {
      boardId: body.boardId,
      elementId: body.elementId,
      userId: user.id,
      user: {
        id: user.id,
        email: user.email,
        displayName: body.displayName,
      },
    };

    client
      .to(boardRoom(body.boardId))
      .emit(CanvasEvents.TYPING_INDICATOR, payload);

    return { ok: true as const };
  }

  @SubscribeMessage(CanvasEvents.TYPING_STOP)
  typingStop(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: WsTypingDto,
  ) {
    const user = this.requireUser(client);
    this.assertInBoard(client, body.boardId);

    const payload = {
      boardId: body.boardId,
      elementId: body.elementId,
      userId: user.id,
      user: {
        id: user.id,
        email: user.email,
        displayName: body.displayName,
      },
      stopped: true,
    };

    client
      .to(boardRoom(body.boardId))
      .emit(CanvasEvents.TYPING_INDICATOR, payload);

    return { ok: true as const };
  }

  @SubscribeMessage(CanvasEvents.ELEMENT_CREATE)
  async createElement(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: WsCreateElementDto,
  ) {
    const user = this.requireUser(client);
    this.assertInBoard(client, body.boardId);

    try {
      const { boardId, ...dto } = body;
      const element = await this.elementsService.create(boardId, user.id, dto);

      client.to(boardRoom(boardId)).emit(CanvasEvents.ELEMENT_CREATED, {
        boardId,
        element,
        userId: user.id,
      });

      return { ok: true as const, element };
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage(CanvasEvents.ELEMENT_UPDATE)
  async updateElement(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: WsUpdateElementDto,
  ) {
    const user = this.requireUser(client);
    this.assertInBoard(client, body.boardId);

    try {
      const { boardId, elementId, ...dto } = body;
      const element = await this.elementsService.update(
        boardId,
        elementId,
        user.id,
        dto,
      );

      client.to(boardRoom(boardId)).emit(CanvasEvents.ELEMENT_UPDATED, {
        boardId,
        element,
        userId: user.id,
      });

      return { ok: true as const, element };
    } catch (error) {
      if (error instanceof ConflictException) {
        const response = error.getResponse();
        const payload =
          typeof response === 'string'
            ? { message: response }
            : (response as Record<string, unknown>);

        client.emit(CanvasEvents.ELEMENT_CONFLICT, {
          boardId: body.boardId,
          elementId: body.elementId,
          ...payload,
        });

        return {
          ok: false as const,
          code: 'CONFLICT' as const,
          ...payload,
        };
      }

      throw this.toWsException(error);
    }
  }

  @SubscribeMessage(CanvasEvents.ELEMENT_DELETE)
  async deleteElement(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: WsDeleteElementDto,
  ) {
    const user = this.requireUser(client);
    this.assertInBoard(client, body.boardId);

    try {
      const result = await this.elementsService.remove(
        body.boardId,
        body.elementId,
        user.id,
      );

      client.to(boardRoom(body.boardId)).emit(CanvasEvents.ELEMENT_DELETED, {
        boardId: body.boardId,
        ...result,
        userId: user.id,
      });

      for (const arrowId of result.deletedArrowIds ?? []) {
        client.to(boardRoom(body.boardId)).emit(CanvasEvents.ELEMENT_DELETED, {
          boardId: body.boardId,
          id: arrowId,
          deleted: true,
          causeElementId: result.id,
          userId: user.id,
        });
      }

      return { ok: true as const, ...result };
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  private selectionsMap = new Map<string, Map<string, Set<string>>>();

  private getBoardSelections(boardId: string): Map<string, Set<string>> {
    const map = this.selectionsMap;
    return map.get(boardId) ?? new Map();
  }

  private setBoardSelections(
    boardId: string,
    userId: string,
    elementIds: Set<string>,
  ): void {
    if (!this.selectionsMap.has(boardId)) {
      this.selectionsMap.set(boardId, new Map());
    }
    const boardMap = this.selectionsMap.get(boardId)!;
    let current = boardMap.get(userId);
    if (current === undefined) {
      current = new Set<string>();
    }
    for (const id of elementIds) {
      current.add(id);
    }
    boardMap.set(userId, current);
  }

  private selectionPayload(
    boardId: string,
    user: AuthUser,
    elements: Set<string>,
  ): Record<string, unknown> {
    return {
      boardId,
      userId: user.id,
      user: { id: user.id, email: user.email, displayName: user.displayName },
      elements: Array.from(elements),
    };
  }

  private extractToken(client: Socket): string | undefined {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.trim();
    }

    const queryToken = client.handshake.query?.token;
    if (typeof queryToken === 'string' && queryToken.trim()) {
      return queryToken.trim();
    }

    const header = client.handshake.headers.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      return header.slice('Bearer '.length).trim();
    }

    return undefined;
  }

  private requireUser(client: AuthedSocket): AuthUser {
    if (!client.data?.user) {
      throw new WsException('Unauthorized');
    }
    return client.data.user;
  }

  private assertInBoard(client: AuthedSocket, boardId: string) {
    if (!client.data.boardIds?.has(boardId)) {
      throw new WsException('Join the board room first (board:join)');
    }
  }

  private publicUser(user: AuthUser) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
    };
  }

  private toWsException(error: unknown): WsException {
    if (error instanceof WsException) {
      return error;
    }

    if (
      error instanceof ForbiddenException ||
      error instanceof NotFoundException
    ) {
      const response = error.getResponse();
      const message =
        typeof response === 'string'
          ? response
          : ((response as { message?: string | string[] }).message ??
            error.message);
      return new WsException(message);
    }

    this.logger.error(
      error instanceof Error ? error.message : 'Unknown WS error',
      error instanceof Error ? error.stack : undefined,
    );
    return new WsException('Internal server error');
  }
}

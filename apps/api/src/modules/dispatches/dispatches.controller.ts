import type {
  Dispatch,
  DispatchMessage,
  MemberLocation,
  Page,
} from '@repo/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { z } from 'zod';
import { UserId } from '../auth/user-id.decorator.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { TeamAccess } from '../teams/teams.access.js';
import { notTeamCoordinator } from '../teams/teams.errors.js';
import { uuid } from '../teams/teams.schema.js';
import {
  assigneeNotBrigadista,
  dispatchNotFound,
  fireNotFound,
  invalidStatusTransition,
  noOpenDispatch,
} from './dispatches.errors.js';
import { DispatchesRepository } from './dispatches.repository.js';
import {
  canChangeStatus,
  createDispatch,
  type CreateDispatch,
  dispatchesQuery,
  type DispatchesQuery,
  location,
  messagesQuery,
  newMessage,
  updateDestination,
  type UpdateDestination,
  updateStatus,
} from './dispatches.schema.js';

// The screens poll these every 10-15 s during a dispatch: the per-person limits (20/min, 300/day) would cut them off.
const polled = SkipThrottle({ burst: true, daily: true });

/** Sending brigadistas to a fire, its status and messages, and where the team is. Every route needs a session. */
@Controller()
export class DispatchesController {
  constructor(
    private readonly dispatches: DispatchesRepository,
    private readonly teams: TeamAccess,
    private readonly notifications: NotificationsService,
  ) {}

  /** Tells the dispatch's people (assignees and coordinators) what changed, never the one who did it. */
  private async tell(
    dispatchId: string,
    by: string,
    to: 'assignees' | 'everyone',
    event: (who: { by: string | null; municipality: string | null }) => Parameters<NotificationsService['notify']>[1],
  ) {
    const [people, name] = await Promise.all([this.dispatches.audience(dispatchId), this.dispatches.userName(by)]);
    const recipients = to === 'assignees' ? people.assignees : [...people.assignees, ...people.coordinators];
    this.notifications.notify(
      recipients.filter((id) => id !== by),
      event({ by: name, municipality: people.municipality }),
    );
  }

  @Get('teams/:id/dispatches')
  @polled
  async list(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Query({ schema: dispatchesQuery }) query: DispatchesQuery,
  ): Promise<Page<Dispatch>> {
    const { teamId, roles } = await this.teams.member(raw, userId);
    return this.dispatches.list(
      teamId,
      userId,
      roles.includes('coordenador'),
      query,
    );
  }

  /** The brigadista's own dispatches, whatever team: the app opens straight on the open one. */
  @Get('me/dispatches')
  @polled
  mine(
    @UserId() userId: string,
    @Query({ schema: dispatchesQuery }) query: DispatchesQuery,
  ): Promise<Page<Dispatch>> {
    return this.dispatches.mine(userId, query);
  }

  /**
   * The fire's place is copied, so the dispatch outlives the fire's row; a place that is not a fire has no
   * municipality. Every assignee must be a team brigadista.
   */
  @Post('teams/:id/dispatches')
  async create(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Body({ schema: createDispatch }) body: CreateDispatch,
  ): Promise<Dispatch> {
    const teamId = await this.teams.coordinator(raw, userId);
    const fire =
      'fireId' in body
        ? await this.dispatches.fire(body.fireId)
        : { lat: body.lat, lon: body.lon, municipality_id: null };
    if (!fire) throw fireNotFound();
    if (
      (await this.dispatches.countBrigadistas(teamId, body.assignees)) !==
      body.assignees.length
    )
      throw assigneeNotBrigadista();
    const id = await this.dispatches.create(
      teamId,
      { id: 'fireId' in body ? body.fireId : null, ...fire },
      body.assignees,
      userId,
    );
    await this.tell(id, userId, 'assignees', (w) => ({ kind: 'dispatch_created', dispatchId: id, ...w }));
    return this.dispatches.find(id);
  }

  @Get('dispatches/:id')
  @polled
  async find(
    @UserId() userId: string,
    @Param('id') raw: string,
  ): Promise<Dispatch> {
    const dispatch = await this.visible(raw, userId);
    return this.dispatches.find(dispatch.id);
  }

  @Patch('dispatches/:id/status')
  async setStatus(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Body({ schema: updateStatus }) body: z.infer<typeof updateStatus>,
  ): Promise<Dispatch> {
    const dispatch = await this.visible(raw, userId);
    if (!canChangeStatus(dispatch.status, body.status, dispatch.coordinator))
      throw invalidStatusTransition();
    // Someone else moved it first: the status this check saw is gone.
    if (
      !(await this.dispatches.setStatus(
        dispatch.id,
        dispatch.status,
        body.status,
        userId,
      ))
    )
      throw invalidStatusTransition();
    await this.tell(dispatch.id, userId, 'everyone', ({ by }) => ({
      kind: 'dispatch_status',
      dispatchId: dispatch.id,
      status: body.status,
      by,
    }));
    return this.dispatches.find(dispatch.id);
  }

  /** Coordinators only; the assignees see it as a "destination" message on their next poll. */
  @Patch('dispatches/:id/destination')
  async setDestination(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Body({ schema: updateDestination }) body: UpdateDestination,
  ): Promise<Dispatch> {
    const dispatch = await this.visible(raw, userId);
    if (!dispatch.coordinator) throw notTeamCoordinator();
    if (dispatch.status === 'concluido' || dispatch.status === 'falso_alarme')
      throw invalidStatusTransition();
    let target: { lat: number; lon: number; fireId: string | null };
    if ('fireId' in body) {
      const fire = await this.dispatches.fire(body.fireId);
      if (!fire) throw fireNotFound();
      target = { lat: fire.lat, lon: fire.lon, fireId: body.fireId };
    } else {
      target = { lat: body.lat, lon: body.lon, fireId: null };
    }
    await this.dispatches.setDestination(
      dispatch.id,
      target,
      `${target.lat.toFixed(4)},${target.lon.toFixed(4)}`,
      userId,
    );
    await this.tell(dispatch.id, userId, 'assignees', ({ by }) => ({
      kind: 'dispatch_destination',
      dispatchId: dispatch.id,
      by,
    }));
    return this.dispatches.find(dispatch.id);
  }

  @Get('dispatches/:id/messages')
  @polled
  async messages(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Query({ schema: messagesQuery }) query: z.infer<typeof messagesQuery>,
  ): Promise<DispatchMessage[]> {
    const dispatch = await this.visible(raw, userId);
    return this.dispatches.messages(dispatch.id, query.after);
  }

  @Post('dispatches/:id/messages')
  async addMessage(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Body({ schema: newMessage }) body: z.infer<typeof newMessage>,
  ): Promise<DispatchMessage> {
    const dispatch = await this.visible(raw, userId);
    const message = await this.dispatches.addMessage(dispatch.id, userId, body.body);
    await this.tell(dispatch.id, userId, 'everyone', ({ by }) => ({
      kind: 'dispatch_message',
      dispatchId: dispatch.id,
      by,
      text: body.body,
    }));
    return message;
  }

  /** My last position, kept only while I have an open dispatch; never a history. */
  @Put('me/location')
  @HttpCode(204)
  @polled
  async saveLocation(
    @UserId() userId: string,
    @Body({ schema: location }) body: z.infer<typeof location>,
  ): Promise<void> {
    if (!(await this.dispatches.saveLocation(userId, body)))
      throw noOpenDispatch();
  }

  @Get('teams/:id/locations')
  @polled
  async locations(
    @UserId() userId: string,
    @Param('id') raw: string,
  ): Promise<MemberLocation[]> {
    return this.dispatches.teamLocations(
      await this.teams.coordinator(raw, userId),
    );
  }

  /** A malformed id, an unknown dispatch and one I may not see are the same 404. */
  private async visible(raw: string, userId: string) {
    const id = uuid.safeParse(raw);
    const dispatch = id.success
      ? await this.dispatches.access(id.data, userId)
      : undefined;
    if (!dispatch) throw dispatchNotFound();
    return dispatch;
  }
}

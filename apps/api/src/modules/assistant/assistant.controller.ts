import type { AssistantMessage, AssistantReply, Conversation, Memories } from '@repo/contracts';
import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { UserId } from '../auth/user-id.decorator.js';
import { uuid } from '../teams/teams.schema.js';
import { conversationNotFound, memoryNotFound } from './assistant.errors.js';
import { AssistantRepository } from './assistant.repository.js';
import { sendMessage, type SendMessage } from './assistant.schema.js';
import { AssistantService } from './assistant.service.js';

/** The assistant and what it remembers. Every route needs a session; everything is the person's own. */
@Controller()
export class AssistantController {
  constructor(
    private readonly assistant: AssistantService,
    private readonly repository: AssistantRepository,
  ) {}

  // Each message costs several model calls.
  @Throttle({ burst: { limit: 10, ttl: 60_000 }, daily: { limit: 200, ttl: 86_400_000 } })
  @Post('assistant/messages')
  send(@UserId() userId: string, @Body({ schema: sendMessage }) body: SendMessage): Promise<AssistantReply> {
    return this.assistant.send(userId, body);
  }

  @Get('assistant/conversations')
  conversations(@UserId() userId: string): Promise<Conversation[]> {
    return this.repository.conversations(userId);
  }

  @Get('assistant/conversations/:id/messages')
  async messages(@UserId() userId: string, @Param('id') raw: string): Promise<AssistantMessage[]> {
    const id = uuid.safeParse(raw);
    const conversation = id.success ? await this.repository.conversation(id.data, userId) : undefined;
    if (!conversation) throw conversationNotFound();
    return this.repository.messages(conversation.id);
  }

  @Get('me/memories')
  memories(@UserId() userId: string): Promise<Memories> {
    return this.repository.memories(userId);
  }

  @Delete('me/memories/:id')
  @HttpCode(204)
  async forget(@UserId() userId: string, @Param('id') raw: string): Promise<void> {
    const id = uuid.safeParse(raw);
    if (!id.success || !(await this.repository.deleteMemory(userId, id.data))) throw memoryNotFound();
  }
}

import { Body, Controller, Get, HttpCode, Post, Sse, type MessageEvent } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Observable } from 'rxjs';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ChatEventsService } from './chat-events.service';
import { ChatService } from './chat.service';
import { SendChatMessageDto } from './dto/send-chat-message.dto';

@ApiTags('chat')
@ApiBearerAuth()
@Controller('chat')
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly events: ChatEventsService,
  ) {}

  @Get('conversation')
  @ApiOperation({ summary: 'Get or create my live chat conversation' })
  conversation(@CurrentUser('id') userId: string) {
    return this.chat.getOrCreate(userId);
  }

  @Post('messages')
  @ApiOperation({ summary: 'Send a live chat message' })
  send(@CurrentUser('id') userId: string, @Body() dto: SendChatMessageDto) {
    return this.chat.sendFromUser(userId, dto.body);
  }

  @Post('read')
  @ApiOperation({ summary: 'Mark my live chat as read' })
  read(@CurrentUser('id') userId: string) {
    return this.chat.markUserRead(userId);
  }

  @Post('typing')
  @HttpCode(204)
  @ApiOperation({ summary: 'Broadcast that I am typing' })
  async typing(@CurrentUser('id') userId: string): Promise<void> {
    await this.chat.setUserTyping(userId);
  }

  @Get('status')
  @ApiOperation({ summary: 'Support availability and unread chat count' })
  status(@CurrentUser('id') userId: string) {
    return this.chat.getStatus(userId);
  }

  @Sse('stream')
  @ApiOperation({ summary: 'Server-sent events for live chat' })
  stream(@CurrentUser('id') userId: string): Observable<MessageEvent> {
    return this.events.streamForUser(userId);
  }
}

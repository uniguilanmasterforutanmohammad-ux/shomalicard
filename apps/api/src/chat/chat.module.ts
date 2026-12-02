import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminChatController } from './admin-chat.controller';
import { ChatEventsService } from './chat-events.service';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';

@Module({
  imports: [NotificationsModule],
  controllers: [ChatController, AdminChatController],
  providers: [ChatService, ChatEventsService],
  exports: [ChatEventsService],
})
export class ChatModule {}

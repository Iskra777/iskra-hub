import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { MessagesService } from "./messages.service";
import { SendMessageDto } from "./dto/send-message.dto";

@Controller()
export class MessagesController {
  constructor(private messagesService: MessagesService) {}

  @Get("conversations")
  getConversations(@CurrentUser("userId") userId: string) {
    return this.messagesService.getMyConversations(userId);
  }

  @Post("conversations/with/:username")
  getOrCreate(@CurrentUser("userId") userId: string, @Param("username") username: string) {
    return this.messagesService.getOrCreateConversation(userId, username);
  }

  @Get("conversations/:id/messages")
  getMessages(
    @CurrentUser("userId") userId: string,
    @Param("id") conversationId: string,
    @Query("cursor") cursor?: string,
    @Query("take") take?: string,
  ) {
    return this.messagesService.getMessages(userId, conversationId, cursor, take ? Number(take) : undefined);
  }

  @Post("conversations/:id/messages")
  sendMessage(
    @CurrentUser("userId") userId: string,
    @Param("id") conversationId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.messagesService.sendMessage(userId, conversationId, dto.content);
  }
}

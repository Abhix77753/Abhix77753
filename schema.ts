import { z } from "zod";

export interface ChatMessage {
  id: string;
  content: string;
  sender: 'user' | 'stranger' | 'system';
  timestamp: Date;
}

export interface ConnectionStatus {
  status: 'disconnected' | 'connecting' | 'waiting' | 'connected';
  message: string;
}

export interface ChatRoom {
  id: string;
  user1: string;
  user2: string;
  createdAt: Date;
}

export const messageSchema = z.object({
  type: z.enum(['message', 'typing', 'stop_typing', 'disconnect', 'video_offer', 'video_answer', 'ice_candidate', 'video_request', 'video_accept', 'video_decline', 'video_end', 'set_mode']),
  content: z.string().optional(),
  offer: z.any().optional(),
  answer: z.any().optional(),
  candidate: z.any().optional(),
  mode: z.enum(['text', 'video']).optional(),
});

export type MessagePayload = z.infer<typeof messageSchema>;

export interface WebSocketMessage {
  type: 'message' | 'partner_connected' | 'partner_disconnected' | 'waiting' | 'typing' | 'stop_typing' | 'system' | 'user_count_update' | 'video_offer' | 'video_answer' | 'ice_candidate' | 'video_request' | 'video_accept' | 'video_decline' | 'video_end' | 'auto_video_start';
  content?: string;
  timestamp?: string;
  userCount?: number;
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidate;
  isVideoMode?: boolean;
}

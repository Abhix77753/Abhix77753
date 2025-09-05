import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { messageSchema, type WebSocketMessage } from "@shared/schema";

interface ConnectedUser {
  ws: WebSocket;
  id: string;
  partner?: ConnectedUser;
  mode: 'text' | 'video';
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // WebSocket server on distinct path to avoid conflicts with Vite HMR
  const wss = new WebSocketServer({ 
    server: httpServer, 
    path: '/ws' 
  });

  let waitingTextUser: ConnectedUser | null = null;
  let waitingVideoUser: ConnectedUser | null = null;
  const connectedUsers = new Map<string, ConnectedUser>();

  function generateUserId(): string {
    return Math.random().toString(36).substr(2, 9);
  }

  function sendMessage(user: ConnectedUser, message: WebSocketMessage) {
    if (user.ws.readyState === WebSocket.OPEN) {
      user.ws.send(JSON.stringify(message));
    }
  }

  function broadcastUserCount() {
    const userCount = connectedUsers.size;
    const message: WebSocketMessage = {
      type: 'user_count_update',
      userCount: userCount,
      timestamp: new Date().toISOString()
    };

    connectedUsers.forEach((user) => {
      sendMessage(user, message);
    });
  }

  function pairUsers(user1: ConnectedUser, user2: ConnectedUser) {
    user1.partner = user2;
    user2.partner = user1;
    
    const isVideoMode = user1.mode === 'video' && user2.mode === 'video';
    
    sendMessage(user1, { 
      type: 'partner_connected',
      timestamp: new Date().toISOString(),
      isVideoMode
    });
    sendMessage(user2, { 
      type: 'partner_connected',
      timestamp: new Date().toISOString(),
      isVideoMode
    });
    
    // Auto-start video for video mode users
    if (isVideoMode) {
      setTimeout(() => {
        sendMessage(user1, { 
          type: 'auto_video_start',
          timestamp: new Date().toISOString()
        });
        sendMessage(user2, { 
          type: 'auto_video_start',
          timestamp: new Date().toISOString()
        });
      }, 1000);
    }
  }

  function unpairUser(user: ConnectedUser) {
    if (user.partner) {
      const partner = user.partner;
      partner.partner = undefined;
      
      sendMessage(partner, { 
        type: 'partner_disconnected',
        timestamp: new Date().toISOString()
      });
      
      // Put the partner back in waiting state based on their mode
      if (partner.mode === 'video') {
        waitingVideoUser = partner;
      } else {
        waitingTextUser = partner;
      }
      
      sendMessage(partner, { 
        type: 'waiting',
        timestamp: new Date().toISOString()
      });
    }
    user.partner = undefined;
  }

  wss.on('connection', (ws: WebSocket) => {
    const userId = generateUserId();
    const user: ConnectedUser = { ws, id: userId, mode: 'text' }; // Default to text mode
    connectedUsers.set(userId, user);

    console.log(`User ${userId} connected`);

    // Broadcast updated user count to all users
    broadcastUserCount();

    // Initially put user in waiting state
    sendMessage(user, { 
      type: 'waiting',
      timestamp: new Date().toISOString()
    });

    ws.on('message', (data: Buffer) => {
      try {
        const rawMessage = data.toString();
        const parsedMessage = messageSchema.parse(JSON.parse(rawMessage));
        
        switch (parsedMessage.type) {
          case 'message':
            if (user.partner && parsedMessage.content) {
              sendMessage(user.partner, {
                type: 'message',
                content: parsedMessage.content,
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'typing':
            if (user.partner) {
              sendMessage(user.partner, {
                type: 'typing',
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'stop_typing':
            if (user.partner) {
              sendMessage(user.partner, {
                type: 'stop_typing',
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'set_mode':
            if (parsedMessage.mode) {
              user.mode = parsedMessage.mode;
              
              // Try to pair with appropriate waiting user
              if (user.mode === 'video' && waitingVideoUser && waitingVideoUser.ws.readyState === WebSocket.OPEN) {
                pairUsers(user, waitingVideoUser);
                waitingVideoUser = null;
              } else if (user.mode === 'text' && waitingTextUser && waitingTextUser.ws.readyState === WebSocket.OPEN) {
                pairUsers(user, waitingTextUser);
                waitingTextUser = null;
              } else {
                // Put user in appropriate waiting queue
                if (user.mode === 'video') {
                  waitingVideoUser = user;
                } else {
                  waitingTextUser = user;
                }
                sendMessage(user, { 
                  type: 'waiting',
                  timestamp: new Date().toISOString()
                });
              }
            }
            break;

          case 'disconnect':
            unpairUser(user);
            
            // Try to pair with someone else based on mode
            const waitingUser = user.mode === 'video' ? waitingVideoUser : waitingTextUser;
            if (waitingUser && waitingUser.ws.readyState === WebSocket.OPEN && waitingUser.id !== user.id) {
              pairUsers(user, waitingUser);
              if (user.mode === 'video') {
                waitingVideoUser = null;
              } else {
                waitingTextUser = null;
              }
            } else {
              if (user.mode === 'video') {
                waitingVideoUser = user;
              } else {
                waitingTextUser = user;
              }
              sendMessage(user, { 
                type: 'waiting',
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'video_request':
            if (user.partner) {
              sendMessage(user.partner, {
                type: 'video_request',
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'video_accept':
            if (user.partner) {
              sendMessage(user.partner, {
                type: 'video_accept',
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'video_decline':
            if (user.partner) {
              sendMessage(user.partner, {
                type: 'video_decline',
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'video_offer':
            if (user.partner && parsedMessage.offer) {
              sendMessage(user.partner, {
                type: 'video_offer',
                offer: parsedMessage.offer,
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'video_answer':
            if (user.partner && parsedMessage.answer) {
              sendMessage(user.partner, {
                type: 'video_answer',
                answer: parsedMessage.answer,
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'ice_candidate':
            if (user.partner && parsedMessage.candidate) {
              sendMessage(user.partner, {
                type: 'ice_candidate',
                candidate: parsedMessage.candidate,
                timestamp: new Date().toISOString()
              });
            }
            break;

          case 'video_end':
            if (user.partner) {
              sendMessage(user.partner, {
                type: 'video_end',
                timestamp: new Date().toISOString()
              });
            }
            break;
        }
      } catch (error) {
        console.error('Error processing message:', error);
        sendMessage(user, {
          type: 'system',
          content: 'Error processing your message. Please try again.',
          timestamp: new Date().toISOString()
        });
      }
    });

    ws.on('close', () => {
      console.log(`User ${userId} disconnected`);
      
      unpairUser(user);
      
      if (waitingTextUser === user) {
        waitingTextUser = null;
      }
      if (waitingVideoUser === user) {
        waitingVideoUser = null;
      }
      
      connectedUsers.delete(userId);
      
      // Broadcast updated user count to remaining users
      broadcastUserCount();
    });

    ws.on('error', (error) => {
      console.error(`WebSocket error for user ${userId}:`, error);
    });
  });

  return httpServer;
}

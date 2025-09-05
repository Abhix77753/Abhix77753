import { useCallback, useEffect, useRef, useState } from 'react';
import { WebSocketMessage, ConnectionStatus, ChatMessage } from '@shared/schema';
import { useWebRTC } from './useWebRTC';

interface UseWebSocketProps {
  mode?: 'text' | 'video';
}

export function useWebSocket(props?: UseWebSocketProps) {
  const mode = props?.mode || 'text';
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    status: 'disconnected',
    message: 'Disconnected'
  });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [activeUsers, setActiveUsers] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();
  const isConnectedForWebRTC = connectionStatus.status === 'connected';
  
  const webRTC = useWebRTC({ 
    wsRef, 
    isConnected: isConnectedForWebRTC 
  });

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    setConnectionStatus({ status: 'connecting', message: 'Connecting...' });
    
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnectionStatus({ status: 'waiting', message: 'Looking for stranger...' });
      
      // Send mode information to server
      ws.send(JSON.stringify({ 
        type: 'set_mode', 
        mode: mode 
      }));
    };

    ws.onmessage = (event) => {
      try {
        const data: WebSocketMessage = JSON.parse(event.data);
        
        switch (data.type) {
          case 'message':
            if (data.content) {
              const newMessage: ChatMessage = {
                id: Date.now().toString(),
                content: data.content,
                sender: 'stranger',
                timestamp: new Date(data.timestamp || Date.now())
              };
              setMessages(prev => [...prev, newMessage]);
            }
            break;
            
          case 'partner_connected':
            setConnectionStatus({ status: 'connected', message: 'Connected to stranger' });
            const connectionMsg = data.isVideoMode ? 
              'You are now connected to a stranger for video chat!' : 
              'You are now connected to a stranger. Say hi!';
            const systemMessage: ChatMessage = {
              id: Date.now().toString(),
              content: connectionMsg,
              sender: 'system',
              timestamp: new Date()
            };
            setMessages(prev => [...prev, systemMessage]);
            break;
            
          case 'partner_disconnected':
            setConnectionStatus({ status: 'waiting', message: 'Stranger disconnected' });
            const disconnectMessage: ChatMessage = {
              id: Date.now().toString(),
              content: 'Stranger has disconnected.',
              sender: 'system',
              timestamp: new Date()
            };
            setMessages(prev => [...prev, disconnectMessage]);
            break;
            
          case 'waiting':
            setConnectionStatus({ status: 'waiting', message: 'Looking for stranger...' });
            break;
            
          case 'typing':
            setIsTyping(true);
            break;
            
          case 'stop_typing':
            setIsTyping(false);
            break;
            
          case 'system':
            if (data.content) {
              const sysMessage: ChatMessage = {
                id: Date.now().toString(),
                content: data.content,
                sender: 'system',
                timestamp: new Date()
              };
              setMessages(prev => [...prev, sysMessage]);
            }
            break;
            
          case 'user_count_update':
            if (data.userCount !== undefined) {
              setActiveUsers(data.userCount);
            }
            break;
            
          case 'auto_video_start':
            // Auto-start video for video mode users
            if (mode === 'video') {
              setTimeout(() => {
                webRTC.requestVideo();
              }, 500);
            }
            break;
            
          default:
            // Handle video-related messages with WebRTC hook
            webRTC.handleWebSocketMessage(data);
            break;
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };

    ws.onclose = () => {
      setConnectionStatus({ status: 'disconnected', message: 'Connection lost' });
      wsRef.current = null;
    };

    ws.onerror = () => {
      setConnectionStatus({ status: 'disconnected', message: 'Connection error' });
    };
  }, []);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
    }
  }, []);

  const sendMessage = useCallback((content: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN && content.trim()) {
      const message = {
        type: 'message' as const,
        content: content.trim()
      };
      
      wsRef.current.send(JSON.stringify(message));
      
      const newMessage: ChatMessage = {
        id: Date.now().toString(),
        content: content.trim(),
        sender: 'user',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, newMessage]);
    }
  }, []);

  const sendTyping = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'typing' }));
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      typingTimeoutRef.current = setTimeout(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'stop_typing' }));
        }
      }, 1000);
    }
  }, []);

  const startNewChat = useCallback(() => {
    setMessages([]);
    setIsTyping(false);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'disconnect' }));
    }
    setConnectionStatus({ status: 'waiting', message: 'Looking for stranger...' });
  }, []);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      disconnect();
    };
  }, [disconnect]);

  return {
    connectionStatus,
    messages,
    isTyping,
    activeUsers,
    connect,
    disconnect,
    sendMessage,
    sendTyping,
    startNewChat,
    isConnected: connectionStatus.status === 'connected',
    ...webRTC
  };
}

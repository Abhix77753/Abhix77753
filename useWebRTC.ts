import { useCallback, useEffect, useRef, useState } from 'react';
import { WebSocketMessage } from '@shared/schema';

interface UseWebRTCProps {
  wsRef: React.MutableRefObject<WebSocket | null>;
  isConnected: boolean;
}

export function useWebRTC({ wsRef, isConnected }: UseWebRTCProps) {
  const [isVideoEnabled, setIsVideoEnabled] = useState(false);
  const [incomingVideoCall, setIncomingVideoCall] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const configuration = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  };

  const createPeerConnection = useCallback(() => {
    const pc = new RTCPeerConnection(configuration);
    
    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          type: 'ice_candidate',
          candidate: event.candidate
        }));
      }
    };

    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      setRemoteStream(remoteStream);
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
    };

    return pc;
  }, [wsRef]);

  const startVideo = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: true, 
        audio: true 
      });
      
      setLocalStream(stream);
      setIsVideoEnabled(true);
      
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      // Add tracks to peer connection
      if (peerConnectionRef.current) {
        stream.getTracks().forEach(track => {
          peerConnectionRef.current?.addTrack(track, stream);
        });
      }
    } catch (error) {
      console.error('Error accessing camera:', error);
    }
  }, []);

  const stopVideo = useCallback(() => {
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      setLocalStream(null);
    }
    
    if (remoteStream) {
      setRemoteStream(null);
    }
    
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    
    setIsVideoEnabled(false);
    setIncomingVideoCall(false);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'video_end' }));
    }
  }, [localStream, remoteStream, wsRef]);

  const requestVideo = useCallback(async () => {
    if (!isConnected) return;

    peerConnectionRef.current = createPeerConnection();
    await startVideo();

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'video_request' }));
    }
  }, [isConnected, createPeerConnection, startVideo, wsRef]);

  const acceptVideo = useCallback(async () => {
    setIncomingVideoCall(false);
    peerConnectionRef.current = createPeerConnection();
    await startVideo();

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'video_accept' }));
    }
  }, [createPeerConnection, startVideo, wsRef]);

  const declineVideo = useCallback(() => {
    setIncomingVideoCall(false);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'video_decline' }));
    }
  }, [wsRef]);

  const handleWebSocketMessage = useCallback(async (data: WebSocketMessage) => {
    switch (data.type) {
      case 'video_request':
        setIncomingVideoCall(true);
        break;

      case 'video_accept':
        if (peerConnectionRef.current && localStream) {
          try {
            const offer = await peerConnectionRef.current.createOffer();
            await peerConnectionRef.current.setLocalDescription(offer);
            
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({
                type: 'video_offer',
                offer: offer
              }));
            }
          } catch (error) {
            console.error('Error creating offer:', error);
          }
        }
        break;

      case 'video_decline':
        stopVideo();
        break;

      case 'video_offer':
        if (peerConnectionRef.current && data.offer) {
          try {
            await peerConnectionRef.current.setRemoteDescription(data.offer);
            const answer = await peerConnectionRef.current.createAnswer();
            await peerConnectionRef.current.setLocalDescription(answer);
            
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({
                type: 'video_answer',
                answer: answer
              }));
            }
          } catch (error) {
            console.error('Error handling offer:', error);
          }
        }
        break;

      case 'video_answer':
        if (peerConnectionRef.current && data.answer) {
          try {
            await peerConnectionRef.current.setRemoteDescription(data.answer);
          } catch (error) {
            console.error('Error handling answer:', error);
          }
        }
        break;

      case 'ice_candidate':
        if (peerConnectionRef.current && data.candidate) {
          try {
            await peerConnectionRef.current.addIceCandidate(data.candidate);
          } catch (error) {
            console.error('Error adding ICE candidate:', error);
          }
        }
        break;

      case 'video_end':
        stopVideo();
        break;

      case 'partner_disconnected':
        stopVideo();
        break;
    }
  }, [localStream, stopVideo, wsRef]);

  useEffect(() => {
    return () => {
      stopVideo();
    };
  }, [stopVideo]);

  return {
    isVideoEnabled,
    incomingVideoCall,
    localStream,
    remoteStream,
    localVideoRef,
    remoteVideoRef,
    requestVideo,
    acceptVideo,
    declineVideo,
    stopVideo,
    handleWebSocketMessage
  };
}
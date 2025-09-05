import { useState, useRef, useEffect } from 'react';
import { useWebSocket } from '@/hooks/useWebSocket';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MessageCircle, Users, Plus, Search, Send, Forward, Flag, UserX, Info, User, Video, VideoOff, Phone, PhoneOff } from 'lucide-react';

export default function Chat() {
  const [messageInput, setMessageInput] = useState('');
  const [showWelcome, setShowWelcome] = useState(true);
  const [chatMode, setChatMode] = useState<'text' | 'video' | null>(null);
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  const {
    connectionStatus,
    messages,
    isTyping,
    activeUsers,
    connect,
    disconnect,
    sendMessage,
    sendTyping,
    startNewChat,
    isConnected,
    isVideoEnabled,
    incomingVideoCall,
    localVideoRef,
    remoteVideoRef,
    requestVideo,
    acceptVideo,
    declineVideo,
    stopVideo
  } = useWebSocket({ mode: chatMode || 'text' });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSendMessage = () => {
    if (messageInput.trim() && isConnected) {
      sendMessage(messageInput);
      setMessageInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleInputChange = (value: string) => {
    setMessageInput(value);
    if (value.trim() && isConnected) {
      sendTyping();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const startTextChat = () => {
    setChatMode('text');
    setShowWelcome(false);
    connect();
  };

  const startVideoChat = async () => {
    setChatMode('video');
    setShowWelcome(false);
    connect();
  };

  const handleNewChat = () => {
    startNewChat();
  };

  const getConnectionIndicatorColor = () => {
    switch (connectionStatus.status) {
      case 'connecting':
        return 'bg-yellow-500 connection-pulse';
      case 'waiting':
        return 'bg-blue-500 connection-pulse';
      case 'connected':
        return 'bg-green-500';
      case 'disconnected':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  useEffect(() => {
    if (connectionStatus.status === 'disconnected' && !showWelcome && messages.length > 0) {
      setShowDisconnectModal(true);
    }
  }, [connectionStatus.status, showWelcome, messages.length]);

  // Welcome Screen
  if (showWelcome) {
    return (
      <div className="fixed inset-0 bg-background flex items-center justify-center p-4">
        <div className="max-w-lg w-full text-center space-y-6">
          <div className="space-y-4">
            <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center mx-auto">
              <MessageCircle className="text-primary text-3xl w-8 h-8" />
            </div>
            <h1 className="text-3xl font-bold">Welcome to Stranger Chat</h1>
            <p className="text-muted-foreground text-lg leading-relaxed">
              Connect with random people around the world for spontaneous conversations. 
              Chat anonymously, meet new perspectives, and make unexpected connections.
            </p>
          </div>

          <div className="bg-card rounded-xl p-6 space-y-4">
            <h3 className="font-semibold text-lg">Chat Guidelines</h3>
            <ul className="text-sm text-muted-foreground space-y-2 text-left">
              <li className="flex items-start space-x-2">
                <span className="text-green-500 mt-0.5">✓</span>
                <span>Be respectful and kind to others</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="text-green-500 mt-0.5">✓</span>
                <span>No sharing of personal information</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="text-green-500 mt-0.5">✓</span>
                <span>Report inappropriate behavior</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="text-green-500 mt-0.5">✓</span>
                <span>Have fun and enjoy the conversation!</span>
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <Button 
              onClick={startVideoChat}
              className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 py-4 rounded-xl font-semibold text-lg w-full transition-colors"
              data-testid="button-start-video-chat"
            >
              <Video className="mr-3 w-5 h-5" />
              Video Chat
            </Button>
            
            <Button 
              onClick={startTextChat}
              variant="secondary"
              className="bg-secondary hover:bg-secondary/90 text-secondary-foreground px-8 py-4 rounded-xl font-semibold text-lg w-full transition-colors"
              data-testid="button-start-text-chat"
            >
              <MessageCircle className="mr-3 w-5 h-5" />
              Text Chat
            </Button>
          </div>

          <p className="text-xs text-muted-foreground">
            By using this service, you agree to our terms of service and community guidelines.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background text-foreground">
      {/* Header */}
      <header className="bg-card border-b border-border shadow-lg">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-2">
                <MessageCircle className="text-primary text-2xl w-6 h-6" />
                <h1 className="text-2xl font-bold">Stranger Chat</h1>
              </div>
              <div className="flex items-center space-x-2" data-testid="connection-status">
                <div className={`w-3 h-3 rounded-full ${getConnectionIndicatorColor()}`}></div>
                <span className="text-sm text-muted-foreground">{connectionStatus.message}</span>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Users className="text-muted-foreground w-4 h-4" />
                <span className="text-sm text-muted-foreground" data-testid="text-active-users">{activeUsers} online</span>
              </div>
              <Button 
                onClick={handleNewChat} 
                className="bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg font-medium transition-colors"
                data-testid="button-new-chat"
              >
                <Plus className="mr-2 w-4 h-4" />
                New Chat
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Video Areas */}
      {isVideoEnabled && (
        <div className="bg-card border-b border-border p-4">
          <div className="flex space-x-4 max-w-4xl mx-auto">
            {/* Remote Video */}
            <div className="flex-1 relative bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '16/9' }}>
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
                data-testid="video-remote"
              />
              <div className="absolute bottom-2 left-2 bg-black/50 text-white px-2 py-1 rounded text-sm">
                Stranger
              </div>
            </div>
            
            {/* Local Video */}
            <div className="w-64 relative bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '16/9' }}>
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
                data-testid="video-local"
              />
              <div className="absolute bottom-2 left-2 bg-black/50 text-white px-2 py-1 rounded text-sm">
                You
              </div>
              <Button
                onClick={stopVideo}
                className="absolute top-2 right-2 bg-destructive hover:bg-destructive/90 text-destructive-foreground p-2 rounded-full"
                size="sm"
                data-testid="button-end-video"
              >
                <VideoOff className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Connection States */}
        <div className="p-4">
          {connectionStatus.status === 'waiting' && (
            <div className="text-center py-8" data-testid="waiting-state">
              <div className="bg-card rounded-xl p-8 max-w-md mx-auto">
                <div className="flex flex-col items-center space-y-4">
                  <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center">
                    <Search className="text-primary text-2xl w-8 h-8 connection-pulse" />
                  </div>
                  <h3 className="text-lg font-semibold">Looking for a stranger...</h3>
                  <p className="text-muted-foreground text-center">We're finding someone interesting for you to chat with. This usually takes just a few seconds.</p>
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-primary rounded-full typing-indicator"></div>
                    <div className="w-2 h-2 bg-primary rounded-full typing-indicator" style={{animationDelay: '0.2s'}}></div>
                    <div className="w-2 h-2 bg-primary rounded-full typing-indicator" style={{animationDelay: '0.4s'}}></div>
                  </div>
                  <Button 
                    variant="ghost" 
                    className="text-destructive hover:text-destructive/80 text-sm font-medium"
                    onClick={disconnect}
                    data-testid="button-cancel-waiting"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          )}

          {connectionStatus.status === 'connected' && (
            <div className="text-center py-4" data-testid="connected-state">
              <div className="bg-accent rounded-lg p-3 max-w-sm mx-auto">
                <div className="flex items-center justify-center space-x-2">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <span className="text-sm font-medium">Connected to stranger</span>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    className="text-destructive hover:text-destructive/80 text-xs ml-2 h-auto p-1"
                    onClick={handleNewChat}
                    data-testid="button-disconnect"
                  >
                    <UserX className="w-3 h-3" /> Disconnect
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3" data-testid="chat-messages">
          {messages.map((message) => {
            if (message.sender === 'system') {
              return (
                <div key={message.id} className="text-center">
                  <div className="inline-block bg-muted rounded-full px-4 py-2 text-sm text-muted-foreground message-enter">
                    <Info className="inline mr-2 w-3 h-3" />
                    {message.content}
                  </div>
                </div>
              );
            }

            if (message.sender === 'user') {
              return (
                <div key={message.id} className="flex items-start space-x-3 flex-row-reverse message-enter">
                  <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="text-primary-foreground text-sm w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1 flex-row-reverse">
                      <span className="text-sm font-medium text-primary">You</span>
                      <span className="text-xs text-muted-foreground">{formatTime(message.timestamp)}</span>
                    </div>
                    <div className="bg-primary rounded-lg rounded-tr-sm p-3 max-w-xs">
                      <p className="text-sm text-primary-foreground">{message.content}</p>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div key={message.id} className="flex items-start space-x-3 message-enter">
                <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center flex-shrink-0">
                  <User className="text-muted-foreground text-sm w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="text-sm font-medium text-destructive">Stranger</span>
                    <span className="text-xs text-muted-foreground">{formatTime(message.timestamp)}</span>
                  </div>
                  <div className="bg-card rounded-lg rounded-tl-sm p-3 max-w-xs">
                    <p className="text-sm">{message.content}</p>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="flex items-start space-x-3" data-testid="typing-indicator">
              <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center flex-shrink-0">
                <User className="text-muted-foreground text-sm w-4 h-4" />
              </div>
              <div className="flex-1">
                <div className="bg-card rounded-lg rounded-tl-sm p-3 max-w-xs">
                  <div className="flex space-x-1 items-center">
                    <span className="text-xs text-muted-foreground mr-2">Stranger is typing</span>
                    <div className="flex space-x-1">
                      <div className="w-1 h-1 bg-muted-foreground rounded-full typing-indicator"></div>
                      <div className="w-1 h-1 bg-muted-foreground rounded-full typing-indicator" style={{animationDelay: '0.2s'}}></div>
                      <div className="w-1 h-1 bg-muted-foreground rounded-full typing-indicator" style={{animationDelay: '0.4s'}}></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Message Input */}
      <footer className="bg-card border-t border-border">
        <div className="container mx-auto p-4">
          <form 
            onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }} 
            className="flex items-end space-x-3"
            data-testid="message-form"
          >
            <div className="flex-1">
              <div className="relative">
                <Textarea
                  ref={textareaRef}
                  value={messageInput}
                  onChange={(e) => handleInputChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type your message... (Press Enter to send)"
                  className="w-full bg-input border border-border rounded-lg px-4 py-3 pr-12 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none min-h-[48px] max-h-32"
                  rows={1}
                  data-testid="input-message"
                />
                <div className="absolute bottom-2 right-2 text-xs text-muted-foreground" data-testid="text-message-length">
                  {messageInput.length}/500
                </div>
              </div>
              <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
                <div className="flex items-center space-x-4">
                  <span><kbd className="bg-muted px-1 py-0.5 rounded text-xs">Enter</kbd> to send</span>
                  <span><kbd className="bg-muted px-1 py-0.5 rounded text-xs">Shift+Enter</kbd> for new line</span>
                </div>
                {isConnected && <span data-testid="text-ready-send">Ready to send</span>}
              </div>
            </div>

            <div className="flex flex-col space-y-2">
              <Button
                type="submit"
                disabled={!isConnected || !messageInput.trim()}
                className="bg-primary hover:bg-primary/90 disabled:bg-muted disabled:cursor-not-allowed text-primary-foreground p-3 rounded-lg transition-colors flex items-center justify-center min-w-[48px]"
                data-testid="button-send"
              >
                <Send className="w-4 h-4" />
              </Button>

              <div className="flex space-x-1">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="p-2 text-xs"
                  onClick={isVideoEnabled ? stopVideo : requestVideo}
                  disabled={!isConnected}
                  title={isVideoEnabled ? "End video call" : "Start video call"}
                  data-testid="button-video-toggle"
                >
                  {isVideoEnabled ? <VideoOff className="w-3 h-3" /> : <Video className="w-3 h-3" />}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="p-2 text-xs"
                  onClick={handleNewChat}
                  title="Skip to next stranger"
                  data-testid="button-skip"
                >
                  <Forward className="w-3 h-3" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="p-2 text-xs"
                  title="Report inappropriate behavior"
                  data-testid="button-report"
                >
                  <Flag className="w-3 h-3" />
                </Button>
              </div>
            </div>
          </form>
        </div>
      </footer>

      {/* Incoming Video Call Modal */}
      <Dialog open={incomingVideoCall}>
        <DialogContent className="max-w-md">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center mx-auto">
              <Video className="text-primary text-2xl w-8 h-8" />
            </div>
            <DialogHeader>
              <DialogTitle>Incoming Video Call</DialogTitle>
              <DialogDescription>
                Your chat partner wants to start a video call. Do you want to accept?
              </DialogDescription>
            </DialogHeader>
            <div className="flex space-x-3">
              <Button 
                onClick={acceptVideo}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium flex-1"
                data-testid="button-accept-video"
              >
                <Phone className="mr-2 w-4 h-4" />
                Accept
              </Button>
              <Button 
                variant="destructive"
                onClick={declineVideo}
                className="px-4 py-2 rounded-lg font-medium flex-1"
                data-testid="button-decline-video"
              >
                <PhoneOff className="mr-2 w-4 h-4" />
                Decline
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Disconnect Modal */}
      <Dialog open={showDisconnectModal} onOpenChange={setShowDisconnectModal}>
        <DialogContent className="max-w-md">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 bg-destructive/20 rounded-full flex items-center justify-center mx-auto">
              <UserX className="text-destructive text-2xl w-8 h-8" />
            </div>
            <DialogHeader>
              <DialogTitle>Stranger Disconnected</DialogTitle>
              <DialogDescription>
                Your chat partner has left the conversation. Would you like to find a new stranger?
              </DialogDescription>
            </DialogHeader>
            <div className="flex space-x-3">
              <Button 
                onClick={() => { setShowDisconnectModal(false); handleNewChat(); }}
                className="bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg font-medium flex-1"
                data-testid="button-find-new"
              >
                <Search className="mr-2 w-4 h-4" />
                Find New Stranger
              </Button>
              <Button 
                variant="secondary"
                onClick={() => setShowDisconnectModal(false)}
                className="px-4 py-2 rounded-lg font-medium"
                data-testid="button-close-modal"
              >
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

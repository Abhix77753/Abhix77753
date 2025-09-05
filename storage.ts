import { randomUUID } from "crypto";

// Storage interface for the chat application
// Since this is a real-time chat app, we don't need user persistence
// The WebSocket connections handle user management

export interface IStorage {
  // Chat-related storage methods can be added here if needed
}

export class MemStorage implements IStorage {
  constructor() {
    // Empty constructor for now
  }
}

export const storage = new MemStorage();

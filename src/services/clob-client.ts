import WebSocket from 'ws';
import { CLOBMessage, CLOBClientConfig } from '../types/polymarket';
import { Logger } from '../utils/logger';

export class CLOBClient {
  private ws: WebSocket | null = null;
  private url: string;
  private urls: string[];
  private currentUrlIndex: number = 0;
  private reconnectAttempts: number;
  private reconnectDelay: number;
  private currentReconnectAttempt: number = 0;
  private logger: Logger;
  private messageHandlers: Map<string, (message: any) => void> = new Map();
  private isIntentionallyClosed: boolean = false;

  constructor(config: CLOBClientConfig, logger: Logger) {
    this.url = config.url;
    this.urls = config.urls || [config.url];
    this.currentUrlIndex = 0;
    this.reconnectAttempts = config.reconnectAttempts ?? 10;
    this.reconnectDelay = config.reconnectDelay ?? 1000;
    this.logger = logger;
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const attemptConnect = () => {
        const currentUrl = this.urls[this.currentUrlIndex];
        this.logger.info(`[${this.currentUrlIndex + 1}/${this.urls.length}] Attempting to connect to: ${currentUrl}`);

        try {
          this.ws = new WebSocket(currentUrl);

          this.ws.on('open', () => {
            this.logger.info(`✓ Connected to CLOB WebSocket at ${currentUrl}`);
            this.currentReconnectAttempt = 0;
            resolve();
          });

          this.ws.on('message', (data: string) => {
            this.handleMessage(data);
          });

          this.ws.on('close', (code?: number, reason?: string) => {
            this.logger.info(`WebSocket closed (code: ${code}, reason: ${reason || 'none'})`);
            if (!this.isIntentionallyClosed) {
              this.attemptReconnect();
            }
          });

          this.ws.on('error', (error: Error & { code?: string }) => {
            this.logger.error(`WebSocket error: ${error.message}` + (error.code ? ` (code: ${error.code})` : ''));
            if (this.ws?.readyState === WebSocket.CONNECTING) {
              // Try next endpoint before reconnecting
              if (this.currentUrlIndex < this.urls.length - 1) {
                this.currentUrlIndex++;
                this.logger.info(`Trying next endpoint (${this.currentUrlIndex + 1}/${this.urls.length})...`);
                setTimeout(attemptConnect, 500);
              } else {
                this.currentUrlIndex = 0; // Reset for reconnect attempts
                reject(error);
              }
            }
          });
        } catch (error) {
          if (this.currentUrlIndex < this.urls.length - 1) {
            this.currentUrlIndex++;
            setTimeout(attemptConnect, 500);
          } else {
            this.currentUrlIndex = 0;
            reject(error);
          }
        }
      };

      attemptConnect();
    });
  }

  private async attemptReconnect(): Promise<void> {
    if (this.currentReconnectAttempt >= this.reconnectAttempts) {
      this.logger.error(`Max reconnection attempts (${this.reconnectAttempts}) reached`);
      return;
    }

    this.currentReconnectAttempt++;
    const delay = this.reconnectDelay * Math.pow(2, this.currentReconnectAttempt - 1);
    this.logger.info(`Reconnecting in ${delay}ms (attempt ${this.currentReconnectAttempt}/${this.reconnectAttempts})`);

    setTimeout(() => {
      this.connect().catch(error => {
        this.logger.error(`Reconnection failed: ${error.message}`);
      });
    }, delay);
  }

  private handleMessage(data: string): void {
    try {
      const message: CLOBMessage = JSON.parse(data);
      
      // Always log messages initially for diagnostic
      this.logger.info(`📥 Received message type: ${message.type}`);
      
      if (process.env.DEBUG_MESSAGES === 'true') {
        this.logger.info(`   Full message: ${JSON.stringify(message).substring(0, 500)}`);
      }
      
      for (const [key, handler] of this.messageHandlers) {
        handler(message);
      }
    } catch (error) {
      this.logger.warn(`Failed to parse message: ${error}`);
      this.logger.warn(`Raw data: ${data.substring(0, 200)}`);
    }
  }

  subscribe(assetIds: string[]): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.logger.error('WebSocket not connected');
      return;
    }

    const message = {
      type: 'subscribe',
      asset_ids: assetIds,
    };

    this.logger.info(`📤 Sending subscription message for ${assetIds.length} assets`);
    this.logger.info(`   Message: ${JSON.stringify(message).substring(0, 200)}...`);
    this.ws.send(JSON.stringify(message));
  }

  unsubscribe(assetIds: string[]): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.logger.error('WebSocket not connected');
      return;
    }

    const message = {
      type: 'unsubscribe',
      asset_ids: assetIds,
    };

    this.ws.send(JSON.stringify(message));
    this.logger.info(`Unsubscribed from assets: ${assetIds.join(', ')}`);
  }

  onMessage(handlerId: string, handler: (message: CLOBMessage) => void): void {
    this.messageHandlers.set(handlerId, handler);
  }

  removeMessageHandler(handlerId: string): void {
    this.messageHandlers.delete(handlerId);
  }

  disconnect(): void {
    this.isIntentionallyClosed = true;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.logger.info('Disconnected from CLOB WebSocket');
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}

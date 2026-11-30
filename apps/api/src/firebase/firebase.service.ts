import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';

@Injectable()
export class FirebaseService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseService.name);

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    if (admin.apps.length > 0) {
      return;
    }

    try {
      const serviceAccountJson = this.config.get<string>('FIREBASE_SERVICE_ACCOUNT');
      const serviceAccountPath = this.config.get<string>('GOOGLE_APPLICATION_CREDENTIALS');

      if (serviceAccountJson) {
        let credentials: admin.ServiceAccount;
        try {
          credentials = JSON.parse(serviceAccountJson);
        } catch (parseError) {
          this.logger.error('Invalid JSON format for FIREBASE_SERVICE_ACCOUNT environment variable.', parseError);
          return;
        }

        admin.initializeApp({
          credential: admin.credential.cert(credentials),
        });
        this.logger.log('Firebase Admin initialized from FIREBASE_SERVICE_ACCOUNT.');
      } else if (serviceAccountPath) {
        admin.initializeApp({
          credential: admin.credential.applicationDefault(),
        });
        this.logger.log('Firebase Admin initialized from GOOGLE_APPLICATION_CREDENTIALS.');
      } else {
        this.logger.warn(
          'Firebase Admin credentials not found. Push notifications will fail until FIREBASE_SERVICE_ACCOUNT or GOOGLE_APPLICATION_CREDENTIALS is set in apps/api/.env',
        );
      }
    } catch (error) {
      this.logger.error('Failed to initialize Firebase Admin SDK:', error);
    }
  }

  async sendPushNotification(token: string, title: string, body: string) {
    if (!admin.apps.length) {
      throw new Error(
        'Firebase Admin SDK is not initialized. Please configure FIREBASE_SERVICE_ACCOUNT or GOOGLE_APPLICATION_CREDENTIALS in apps/api/.env',
      );
    }

    try {
      const message: admin.messaging.Message = {
        notification: {
          title,
          body,
        },
        token,
      };

      const response = await admin.messaging().send(message);
      this.logger.log(`Successfully sent message: ${response}`);
      return response;
    } catch (error) {
      this.logger.error('Error sending message:', error);
      throw error;
    }
  }
}

import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import {
  AiConfirmationResponse,
  AiConversationResponse,
  AiProposalItem,
} from '../models/ai-assistant.models';
import { AuthApiService } from './auth-api.service';

@Injectable({ providedIn: 'root' })
export class AiAssistantApiService {
  private readonly http = inject(HttpClient);
  private readonly authApi = inject(AuthApiService);

  createConversation(mensaje?: string): Observable<AiConversationResponse> {
    return this.http
      .post<AiConversationResponse>(
        `${this.authApi.baseUrl}/ai-assistant/conversations`,
        mensaje ? { mensaje } : {},
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  sendMessage(conversationId: string, mensaje: string): Observable<AiConversationResponse> {
    return this.http
      .post<AiConversationResponse>(
        `${this.authApi.baseUrl}/ai-assistant/conversations/${conversationId}/messages`,
        { mensaje },
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  getConversation(conversationId: string): Observable<AiConversationResponse> {
    return this.http
      .get<AiConversationResponse>(
        `${this.authApi.baseUrl}/ai-assistant/conversations/${conversationId}`,
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  editProposal(
    conversationId: string,
    proposalId: string,
    value: unknown,
  ): Observable<AiProposalItem> {
    return this.http
      .patch<AiProposalItem>(
        `${this.authApi.baseUrl}/ai-assistant/conversations/${conversationId}/proposals/${proposalId}`,
        { value },
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  confirmProposal(conversationId: string, proposalId: string): Observable<AiProposalItem> {
    return this.http
      .post<AiProposalItem>(
        `${this.authApi.baseUrl}/ai-assistant/conversations/${conversationId}/proposals/${proposalId}/confirm`,
        {},
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  discardProposal(conversationId: string, proposalId: string): Observable<AiProposalItem> {
    return this.http
      .post<AiProposalItem>(
        `${this.authApi.baseUrl}/ai-assistant/conversations/${conversationId}/proposals/${proposalId}/discard`,
        {},
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  confirmAll(conversationId: string): Observable<AiConfirmationResponse> {
    return this.http
      .post<AiConfirmationResponse>(
        `${this.authApi.baseUrl}/ai-assistant/conversations/${conversationId}/confirm`,
        {},
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      const msg =
        typeof error.error === 'object' && error.error !== null && 'message' in error.error
          ? String(error.error.message)
          : error.message;
      return throwError(
        () => new Error(msg || 'No fue posible comunicarse con el asistente conversacional.'),
      );
    }
    return throwError(() => new Error('Ocurrió un error inesperado con el asistente IA.'));
  }
}

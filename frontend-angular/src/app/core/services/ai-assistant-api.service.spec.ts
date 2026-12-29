import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AiAssistantApiService } from './ai-assistant-api.service';
import { AuthApiService } from './auth-api.service';

describe('AiAssistantApiService', () => {
  let service: AiAssistantApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        AiAssistantApiService,
        { provide: AuthApiService, useValue: { baseUrl: '/api/v1' } },
      ],
    });
    service = TestBed.inject(AiAssistantApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('consume el flujo completo de conversación, edición, confirmación y envío al Core', () => {
    service.createConversation('Mido 175 cm y peso 75 kg').subscribe((res) => expect(res.conversationId).toBe('c1'));
    httpMock.expectOne('/api/v1/ai-assistant/conversations').flush({ conversationId: 'c1', proposals: [] });

    service.sendMessage('c1', 'Tengo molestia en rodilla').subscribe((res) => expect(res.conversationId).toBe('c1'));
    httpMock.expectOne('/api/v1/ai-assistant/conversations/c1/messages').flush({ conversationId: 'c1', proposals: [] });

    service.editProposal('c1', 'p1', 74).subscribe((res) => expect(res.proposalId).toBe('p1'));
    const editReq = httpMock.expectOne('/api/v1/ai-assistant/conversations/c1/proposals/p1');
    expect(editReq.request.method).toBe('PATCH');
    editReq.flush({ proposalId: 'p1', status: 'PENDING' });

    service.confirmProposal('c1', 'p1').subscribe((res) => expect(res.status).toBe('CONFIRMED'));
    httpMock
      .expectOne('/api/v1/ai-assistant/conversations/c1/proposals/p1/confirm')
      .flush({ proposalId: 'p1', status: 'CONFIRMED' });

    service.discardProposal('c1', 'p2').subscribe((res) => expect(res.status).toBe('REJECTED'));
    httpMock
      .expectOne('/api/v1/ai-assistant/conversations/c1/proposals/p2/discard')
      .flush({ proposalId: 'p2', status: 'REJECTED' });

    service.confirmAll('c1').subscribe((res) => expect(res.status).toBe('SENT'));
    httpMock
      .expectOne('/api/v1/ai-assistant/conversations/c1/confirm')
      .flush({ sent: 1, status: 'SENT', proposalIds: ['p1'] });
  });
});

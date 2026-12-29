import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AiAssistantApiService } from '../../core/services/ai-assistant-api.service';
import { AiAssistantPageComponent } from './ai-assistant-page.component';

describe('AiAssistantPageComponent', () => {
  const apiMock = {
    createConversation: vi.fn(),
    sendMessage: vi.fn(),
    confirmProposal: vi.fn(),
    discardProposal: vi.fn(),
    editProposal: vi.fn(),
    confirmAll: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [AiAssistantPageComponent],
      providers: [provideRouter([]), { provide: AiAssistantApiService, useValue: apiMock }],
    }).compileComponents();
  });

  it('inicia conversación, confirma propuesta y la envía explícitamente al Core', () => {
    apiMock.createConversation.mockReturnValue(
      of({
        conversationId: 'conv-123456',
        userId: '1',
        createdAt: 't',
        updatedAt: 't',
        expiresAt: 't',
        proposals: [
          {
            proposalId: 'p1',
            entity: 'PERFIL_FISICO',
            attribute: 'peso_kg',
            value: 75,
            dataType: 'number',
            status: 'PENDING',
            evidence: 'peso 75 kg',
          },
        ],
      }),
    );
    apiMock.confirmProposal.mockReturnValue(
      of({
        proposalId: 'p1',
        entity: 'PERFIL_FISICO',
        attribute: 'peso_kg',
        value: 75,
        dataType: 'number',
        status: 'CONFIRMED',
      }),
    );
    apiMock.confirmAll.mockReturnValue(
      of({ sent: 1, status: 'SENT', proposalIds: ['p1'], message: 'Enviado al Core' }),
    );

    const fixture = TestBed.createComponent(AiAssistantPageComponent);
    const component = fixture.componentInstance;

    component.useQuickPrompt('Peso 75 kg');
    component.send();
    expect(component.proposals().length).toBe(1);

    component.confirmProposal(component.proposals()[0]);
    expect(component.confirmedCount()).toBe(1);

    component.sendConfirmedToCore();
    expect(apiMock.confirmAll).toHaveBeenCalledWith('conv-123456');
    expect(component.confirmationResult()?.sent).toBe(1);
  });
});

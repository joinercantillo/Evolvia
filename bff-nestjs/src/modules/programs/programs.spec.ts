import { BadGatewayException, BadRequestException, HttpException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { AxiosError, AxiosResponse } from 'axios';
import { of, throwError } from 'rxjs';
import { ProgramsController } from './programs.controller';
import { CreateManualProgramDto } from './programs.dto';
import { ProgramsService } from './programs.service';

describe('ProgramsModule (HU-011)', () => {
  const actorReq = { user: { sub: '1', role: 'ATLETA' } };

  const sampleDto: CreateManualProgramDto = {
    objectiveId: 20,
    name: 'Plan Fuerza Base',
    startDate: '2026-04-06',
    endDate: '2026-04-19',
    weeks: [
      {
        weekNumber: 1,
        focus: 'Adaptación técnica',
        sessions: [
          {
            dayIndex: 1,
            durationMin: 45,
            exercises: [{ exerciseId: 1, sets: 3, reps: 12, loadKg: 0, restSeconds: 60 }],
          },
        ],
      },
    ],
  };

  const sampleProgram = {
    id: 101,
    userId: 1,
    trainerId: null,
    objectiveId: 20,
    name: 'Plan Fuerza Base',
    startDate: '2026-04-06',
    endDate: '2026-04-19',
    origin: 'MANUAL',
    validationStatus: 'BORRADOR',
    requiresTrainerApproval: false,
    rulesVersion: '1.0.0',
    disclaimer: 'Aviso',
    weeks: [],
  };

  let http: jest.Mocked<Pick<HttpService, 'get' | 'post' | 'patch'>>;
  let service: ProgramsService;
  let controller: ProgramsController;

  beforeEach(() => {
    http = {
      get: jest.fn(),
      post: jest.fn(),
      patch: jest.fn(),
    };
    service = new ProgramsService(http as unknown as HttpService);
    controller = new ProgramsController(service);
  });

  it('creates a manual program forwarding origin=MANUAL and actor headers', async () => {
    http.post.mockReturnValue(of({ data: sampleProgram } as AxiosResponse));

    const result = await controller.createManual(actorReq, sampleDto);

    expect(result.id).toBe(101);
    expect(http.post).toHaveBeenCalledWith(
      '/internal/users/1/programs',
      expect.objectContaining({ origin: 'MANUAL', name: 'Plan Fuerza Base' }),
      { headers: { 'X-Actor-User-Id': '1', 'X-Actor-Role': 'ATLETA' } },
    );
  });

  it('lists, gets detail, and activates a program', async () => {
    http.get
      .mockReturnValueOnce(
        of({
          data: { userId: 1, rulesVersion: '1.0.0', activeLimitationsCount: 0, disclaimer: 'Aviso', items: [] },
        } as AxiosResponse),
      )
      .mockReturnValueOnce(of({ data: sampleProgram } as AxiosResponse));
    http.patch.mockReturnValue(
      of({ data: { ...sampleProgram, validationStatus: 'ACTIVO' } } as AxiosResponse),
    );

    const list = await controller.list(actorReq);
    expect(list.userId).toBe(1);

    const detail = await controller.detail(actorReq, 101);
    expect(detail.id).toBe(101);

    const activated = await controller.activate(actorReq, 101);
    expect(activated.validationStatus).toBe('ACTIVO');
  });

  it('rejects non-positive ids on detail and activate', () => {
    expect(() => controller.detail(actorReq, 0)).toThrow(BadRequestException);
    expect(() => controller.activate(actorReq, -5)).toThrow(BadRequestException);
  });

  it('propagates Core 409/422 errors with errorCode and falls back to 502 on network error', async () => {
    const conflictErr = new AxiosError('Conflict', '409', undefined, undefined, {
      status: 409,
      data: { message: 'Requiere entrenador', errorCode: 'TRAINER_APPROVAL_REQUIRED' },
    } as AxiosResponse);
    http.patch.mockReturnValueOnce(throwError(() => conflictErr));

    await expect(service.activateProgram({ userId: '1', role: 'ATLETA' }, 101)).rejects.toThrow(
      HttpException,
    );

    const noMsgErr = new AxiosError('Unprocessable', '422', undefined, undefined, {
      status: 422,
      data: {},
    } as AxiosResponse);
    http.post.mockReturnValueOnce(throwError(() => noMsgErr));
    await expect(service.createManualProgram({ userId: '1', role: 'ATLETA' }, sampleDto)).rejects.toThrow(
      HttpException,
    );

    http.get.mockReturnValueOnce(throwError(() => new Error('ECONNREFUSED')));
    await expect(service.listPrograms({ userId: '1', role: 'ATLETA' })).rejects.toThrow(
      BadGatewayException,
    );
  });
});

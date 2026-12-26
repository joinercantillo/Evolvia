import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ExerciseCatalogFacets,
  ExerciseCatalogItem,
  ExerciseDifficulty,
  ExerciseDetail,
  ExerciseEligibilityFilter,
  ExerciseEnvironment,
} from '../../core/models/exercise.models';
import { ExercisesApiService } from '../../core/services/exercises-api.service';

const DEFAULT_PAGE_SIZE = 6;
const MAX_SEARCH_LENGTH = 120;
const SAFE_SEARCH_PATTERN = /^[\p{L}\p{N}\s\-_,./()]+$/u;

const ENVIRONMENT_LABELS: Record<ExerciseEnvironment, string> = {
  CASA_SIN_EQUIPO: 'Casa sin equipo',
  CASA_CON_EQUIPO: 'Casa con equipo',
  GIMNASIO: 'Gimnasio',
};

const DIFFICULTY_LABELS: Record<ExerciseDifficulty, string> = {
  PRINCIPIANTE: 'Principiante',
  INTERMEDIO: 'Intermedio',
  AVANZADO: 'Avanzado',
};

const EQUIPMENT_LABELS: Record<string, string> = {
  SIN_EQUIPO: 'Sin equipo',
  BANDA_ELASTICA: 'Banda elástica',
  COLCHONETA: 'Colchoneta',
  MANCUERNAS: 'Mancuernas',
  BARRA: 'Barra',
  MAQUINA: 'Máquina',
};

@Component({
  selector: 'app-exercise-catalog-page',
  imports: [FormsModule],
  templateUrl: './exercise-catalog-page.component.html',
})
export class ExerciseCatalogPageComponent implements OnInit {
  private readonly api = inject(ExercisesApiService);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly items = signal<ExerciseCatalogItem[]>([]);
  readonly facets = signal<ExerciseCatalogFacets>({
    muscleGroups: [],
    difficultyLevels: ['PRINCIPIANTE', 'INTERMEDIO', 'AVANZADO'],
    equipments: [],
    environments: ['CASA_SIN_EQUIPO', 'CASA_CON_EQUIPO', 'GIMNASIO'],
  });
  readonly disclaimer = signal<string>(
    'La información registrada es autodeclarada y no constituye diagnóstico ni tratamiento médico.',
  );
  readonly rulesVersion = signal<string>('1.0.0');
  readonly activeLimitationsCount = signal<number>(0);

  readonly page = signal<number>(0);
  readonly size = signal<number>(DEFAULT_PAGE_SIZE);
  readonly totalElements = signal<number>(0);
  readonly totalPages = signal<number>(0);

  readonly search = signal<string>('');
  readonly searchValidationError = signal<string | null>(null);
  readonly muscleGroup = signal<string>('');
  readonly difficulty = signal<ExerciseDifficulty | ''>('');
  readonly equipment = signal<string>('');
  readonly environment = signal<ExerciseEnvironment | ''>('');
  readonly eligibility = signal<ExerciseEligibilityFilter>('ALL');

  readonly brokenMediaIds = signal<ReadonlySet<number>>(new Set());

  readonly detailOpen = signal<boolean>(false);
  readonly detailLoading = signal<boolean>(false);
  readonly detailError = signal<string | null>(null);
  readonly selectedDetail = signal<ExerciseDetail | null>(null);

  readonly hasActiveFilters = computed(
    () =>
      Boolean(this.search().trim()) ||
      Boolean(this.muscleGroup()) ||
      Boolean(this.difficulty()) ||
      Boolean(this.equipment()) ||
      Boolean(this.environment()) ||
      this.eligibility() !== 'ALL',
  );

  readonly blockedCountInPage = computed(
    () => this.items().filter((item) => !item.allowed).length,
  );

  readonly displayRangeText = computed(() => {
    const total = this.totalElements();
    const count = this.items().length;
    if (total === 0) {
      return 'Mostrando 0 ejercicios';
    }
    const start = this.page() * this.size() + 1;
    const end = Math.min(start + count - 1, total);
    return `Mostrando ${start}–${end} de ${total} ejercicios`;
  });

  ngOnInit(): void {
    this.loadCatalog();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.detailOpen()) {
      this.closeDetail();
    }
  }

  loadCatalog(): void {
    this.loading.set(true);
    this.error.set(null);

    this.api
      .listExercises({
        q: this.search().trim() || undefined,
        muscleGroup: this.muscleGroup() || undefined,
        difficulty: this.difficulty() || undefined,
        equipment: this.equipment() || undefined,
        environment: this.environment() || undefined,
        eligibility: this.eligibility(),
        page: this.page(),
        size: this.size(),
      })
      .subscribe({
        next: (response) => {
          this.items.set(response.items);
          this.facets.set(response.facets);
          this.disclaimer.set(response.disclaimer);
          this.rulesVersion.set(response.rulesVersion);
          this.activeLimitationsCount.set(response.activeLimitationsCount);
          this.page.set(response.page);
          this.totalElements.set(response.totalElements);
          this.totalPages.set(response.totalPages);
          this.loading.set(false);
        },
        error: (err: Error) => {
          this.error.set(err.message || 'No fue posible cargar el catálogo de ejercicios.');
          this.loading.set(false);
        },
      });
  }

  onSearchChange(value: string): void {
    this.search.set(value);
    this.validateSearchInput(value);
  }

  applyFilters(): void {
    if (!this.validateSearchInput(this.search())) {
      return;
    }
    this.page.set(0);
    this.loadCatalog();
  }

  clearFilters(): void {
    this.search.set('');
    this.searchValidationError.set(null);
    this.muscleGroup.set('');
    this.difficulty.set('');
    this.equipment.set('');
    this.environment.set('');
    this.eligibility.set('ALL');
    this.page.set(0);
    this.loadCatalog();
  }

  private validateSearchInput(raw: string): boolean {
    const trimmed = raw.trim();
    if (!trimmed) {
      this.searchValidationError.set(null);
      return true;
    }
    if (trimmed.length > MAX_SEARCH_LENGTH) {
      this.searchValidationError.set(`La búsqueda no puede superar ${MAX_SEARCH_LENGTH} caracteres.`);
      return false;
    }
    if (!SAFE_SEARCH_PATTERN.test(trimmed)) {
      this.searchValidationError.set('Usa solo letras, números, espacios o signos básicos (-, _, ., /, ,).');
      return false;
    }
    this.searchValidationError.set(null);
    return true;
  }

  previousPage(): void {
    if (this.page() > 0) {
      this.page.update((current) => current - 1);
      this.loadCatalog();
    }
  }

  nextPage(): void {
    if (this.page() + 1 < this.totalPages()) {
      this.page.update((current) => current + 1);
      this.loadCatalog();
    }
  }

  openDetail(exerciseId: number): void {
    this.detailOpen.set(true);
    this.detailLoading.set(true);
    this.detailError.set(null);
    this.selectedDetail.set(null);

    this.api.getExerciseDetail(exerciseId).subscribe({
      next: (detail) => {
        this.selectedDetail.set(detail);
        this.detailLoading.set(false);
      },
      error: (err: Error) => {
        this.detailError.set(err.message || 'No fue posible cargar la ficha del ejercicio.');
        this.detailLoading.set(false);
      },
    });
  }

  closeDetail(): void {
    this.detailOpen.set(false);
    this.detailError.set(null);
    this.selectedDetail.set(null);
  }

  markMediaBroken(exerciseId: number): void {
    const next = new Set(this.brokenMediaIds());
    next.add(exerciseId);
    this.brokenMediaIds.set(next);
  }

  canRenderVisual(item: ExerciseCatalogItem): boolean {
    return Boolean(item.media.url) && !this.brokenMediaIds().has(item.id);
  }

  difficultyBars(level: ExerciseDifficulty): number {
    switch (level) {
      case 'PRINCIPIANTE':
        return 1;
      case 'INTERMEDIO':
        return 2;
      case 'AVANZADO':
        return 3;
      default:
        return 1;
    }
  }

  difficultyLabel(level: ExerciseDifficulty): string {
    return DIFFICULTY_LABELS[level] ?? level;
  }

  environmentLabel(env: ExerciseEnvironment): string {
    return ENVIRONMENT_LABELS[env] ?? env;
  }

  equipmentLabel(equipment: string): string {
    return EQUIPMENT_LABELS[equipment] ?? equipment.replace(/_/g, ' ').toLowerCase();
  }

  muscleGroupLabel(group: string): string {
    if (!group) return '';
    return group.charAt(0).toUpperCase() + group.slice(1);
  }
}

/** Datos FICTICIOS del dashboard demo (HU-004). Nada de esto es actividad real. */
export interface DemoWorkout {
  title: string;
  detail: string;
  durationMin: number;
  level: string;
  img: string;
  alt: string;
}

export const DEMO_WORKOUTS: DemoWorkout[] = [
  {
    title: 'Fuerza torso',
    detail: 'Press banca, remo y curls',
    durationMin: 45,
    level: 'Intermedio',
    img: 'https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?auto=format&fit=crop&w=800&q=70',
    alt: 'Persona levantando una barra con peso en el gimnasio',
  },
  {
    title: 'Piernas y glúteos',
    detail: 'Sentadillas y peso muerto rumano',
    durationMin: 50,
    level: 'Intermedio',
    img: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=70',
    alt: 'Mujer entrenando piernas con mancuernas en el gimnasio',
  },
  {
    title: 'Cardio HIIT',
    detail: 'Intervalos cortos de alta intensidad',
    durationMin: 25,
    level: 'Todos',
    img: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?auto=format&fit=crop&w=800&q=70',
    alt: 'Atleta haciendo ejercicio funcional de alta intensidad',
  },
  {
    title: 'Movilidad y core',
    detail: 'Estiramientos y trabajo de zona media',
    durationMin: 20,
    level: 'Principiante',
    img: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=800&q=70',
    alt: 'Persona haciendo movilidad y ejercicios de core en casa',
  },
];

export const DEMO_SUMMARY = {
  workoutsThisWeek: 4,
  workoutsGoal: 5,
  minutesThisWeek: 140,
  streakDays: 6,
  level: 'Intermedio',
};

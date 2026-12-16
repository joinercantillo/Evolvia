import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TopBarComponent } from '../../shared/components/top-bar/top-bar.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [TopBarComponent, RouterLink],
  template: `
    <div class="page-bg">
      <app-top-bar />
      <main class="container">
        <section class="hero glass glass-panel">
          <span class="ripples" aria-hidden="true"><span class="ripple"></span><span class="ripple"></span><span class="ripple"></span></span>
          <span class="demo-badge">DEMO FRONTEND · SIN BACKEND (HU-004)</span>
          <h1>Tu entrenamiento,<br />evolucionando contigo</h1>
          <p class="lead">
            EVOLVIA combina rutinas personalizadas, seguimiento de tu progreso y
            acompañamiento profesional para que cada sesión cuente.
          </p>
          <div class="cta">
            <a routerLink="/register" class="btn btn-primary">Crear cuenta</a>
            <a routerLink="/login" class="btn btn-ghost">Iniciar sesión</a>
          </div>
          <p class="hint">Demo: usa <strong>demo@evolvia.demo</strong> para entrar, o crea una cuenta ficticia nueva.</p>
        </section>

        <section class="cards" aria-label="Qué ofrece EVOLVIA">
          @for (card of cards; track card.title) {
            <article class="glass glass-panel card photo-zoom">
              <img [src]="card.img" [alt]="card.alt" loading="lazy" width="800" height="500" />
              <div class="card-body">
                <h2>{{ card.title }}</h2>
                <p>{{ card.text }}</p>
              </div>
            </article>
          }
        </section>

        <section class="glass glass-panel strip photo-zoom">
          <div>
            <h2>Programas para cada objetivo</h2>
            <p>Gimnasio, casa con equipo o casa sin equipo: tu plan se adapta a tu espacio, tu nivel y tu disponibilidad. <em>(Vista previa HU-004; los programas llegan en historias futuras.)</em></p>
          </div>
          <img
            src="https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=900&q=70"
            alt="Persona entrenando con equipo de gimnasio"
            loading="lazy"
            width="900" height="560"
          />
        </section>
      </main>
    </div>
  `,
  styleUrl: './home-page.css',
})
export class HomePageComponent {
  readonly cards = [
    {
      title: 'Plan a tu medida',
      text: 'Rutinas según tu objetivo, nivel y limitaciones físicas.',
      img: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?auto=format&fit=crop&w=800&q=70',
      alt: 'Persona entrenando con intensidad en un gimnasio',
    },
    {
      title: 'Progreso visible',
      text: 'Registra sesiones y evolución antropométrica semana a semana.',
      img: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=800&q=70',
      alt: 'Atleta realizando un ejercicio con cuerdas de entrenamiento',
    },
    {
      title: 'Acompañamiento',
      text: 'Tu entrenador puede revisar y ajustar tu programa cuando lo necesitas.',
      img: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?auto=format&fit=crop&w=800&q=70',
      alt: 'Entrenador personal supervisando a su alumno en el gimnasio',
    },
  ];
}

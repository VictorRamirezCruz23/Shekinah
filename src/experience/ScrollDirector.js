/* ========================================================
   SCROLL DIRECTOR — Orquestación cinematográfica con GSAP + ScrollTrigger
   Vincula las 5 secciones reales con el SceneManager 3D y anima
   la aparición editorial de textos con suavidad y limpieza total.
   ======================================================== */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function createScrollDirector(sceneManager, { onSectionChange } = {}) {
    const triggers = [];
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 1. Barra superior de progreso global (detallito dorado)
    const progressFill = document.getElementById('scrollProgressFill');
    if (progressFill) {
        const barTween = gsap.to(progressFill, {
            width: '100%',
            ease: 'none',
            scrollTrigger: {
                trigger: '#homeRoot',
                start: 'top top',
                end: 'bottom bottom',
                scrub: 0.25,
            },
        });
        if (barTween.scrollTrigger) triggers.push(barTween.scrollTrigger);
    }

    // 2. Vincular cada una de las 5 secciones narrativas con su escena 3D
    const sections = gsap.utils.toArray('.home-section[data-slide]');
    sections.forEach((section, index) => {
        const st = ScrollTrigger.create({
            trigger: section,
            start: 'top 65%',
            end: 'bottom 35%',
            scrub: 1.2,
            onEnter: () => {
                sceneManager?.setSceneState(index, 0);
                onSectionChange?.(index);
            },
            onEnterBack: () => {
                sceneManager?.setSceneState(index, 1);
                onSectionChange?.(index);
            },
            onUpdate: (self) => {
                sceneManager?.setSceneState(index, self.progress);
                // Resaltar paso activo en Escena 4 (8 pasos de importación aérea)
                if (index === 3) {
                    const items = section.querySelectorAll('.step-item-apple');
                    const activeIdx = Math.min(Math.floor(self.progress * items.length), items.length - 1);
                    items.forEach((el, i) => el.classList.toggle('is-active-step', i === activeIdx));
                }
            },
        });
        triggers.push(st);

        // Aparición editorial gradual de títulos y bloques de texto
        if (!prefersReducedMotion) {
            const revealTargets = section.querySelectorAll('.gs-reveal');
            if (revealTargets.length) {
                const tween = gsap.fromTo(
                    revealTargets,
                    { y: 28, opacity: 0 },
                    {
                        y: 0,
                        opacity: 1,
                        duration: 0.85,
                        stagger: 0.08,
                        ease: 'power3.out',
                        scrollTrigger: {
                            trigger: section,
                            start: 'top 78%',
                            once: true,
                        },
                    }
                );
                if (tween.scrollTrigger) triggers.push(tween.scrollTrigger);
            }
        }
    });

    return {
        refresh() {
            ScrollTrigger.refresh();
        },
        destroy() {
            triggers.forEach((t) => t.kill());
            triggers.length = 0;
        },
    };
}

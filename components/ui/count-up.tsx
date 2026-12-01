"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Anime la portion numérique d'une valeur (0 → cible) au montage.
 * Préserve le préfixe (+, $) et le suffixe (R, %, …) et le nombre de décimales.
 * Valeurs non numériques (ex : "∞") affichées telles quelles.
 * Robuste : si l'animation ne peut pas tourner (reduce-motion, onglet caché →
 * requestAnimationFrame gelé), on affiche DIRECTEMENT la valeur finale. Le chiffre
 * n'est donc jamais bloqué sur "0". Si l'onglet redevient visible, on anime alors.
 */
export function CountUp({ value, duration = 850, delay = 0, className }: { value: string; duration?: number; delay?: number; className?: string }) {
  const match = value.match(/^([^\d-]*)(-?\d[\d.]*)(.*)$/s);
  const [display, setDisplay] = useState<string>(() => (match ? `${match[1]}0${match[3]}` : value));
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (!match) { setDisplay(value); return; }
    const pre = match[1], post = match[3];
    const target = parseFloat(match[2]);
    const decimals = (match[2].split(".")[1] ?? "").length;

    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Pas d'animation possible/utile → on montre la vraie valeur, point.
    if (reduce || !Number.isFinite(target)) { setDisplay(value); return; }

    let fallback: ReturnType<typeof setTimeout> | undefined;

    function animate() {
      let start: number | null = null;
      const startDelay = delay;
      function tick(now: number) {
        if (start === null) start = now + startDelay;
        const elapsed = now - start;
        if (elapsed < 0) { raf.current = requestAnimationFrame(tick); return; }
        const p = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - p, 3); // ease-out cubic
        setDisplay(`${pre}${(target * eased).toFixed(decimals)}${post}`);
        if (p < 1) raf.current = requestAnimationFrame(tick);
        else setDisplay(value);
      }
      raf.current = requestAnimationFrame(tick);
      // Filet de sécurité : si rAF est gelé malgré tout, on snap sur la valeur finale.
      fallback = setTimeout(() => setDisplay(value), startDelay + duration + 600);
    }

    // Onglet caché → rAF est gelé : on affiche la valeur finale tout de suite,
    // et on anime seulement si/quand l'onglet redevient visible.
    if (typeof document !== "undefined" && document.hidden) {
      setDisplay(value);
      const onVisible = () => {
        if (!document.hidden) {
          document.removeEventListener("visibilitychange", onVisible);
          setDisplay(match ? `${pre}0${post}` : value);
          animate();
        }
      };
      document.addEventListener("visibilitychange", onVisible);
      return () => {
        document.removeEventListener("visibilitychange", onVisible);
        if (raf.current) cancelAnimationFrame(raf.current);
        if (fallback) clearTimeout(fallback);
      };
    }

    animate();
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
      if (fallback) clearTimeout(fallback);
    };
  }, [value, duration, delay]); // eslint-disable-line react-hooks/exhaustive-deps

  return <span className={className}>{display}</span>;
}

# Plan de Implementación: Juego de Dominó

Este documento detalla el plan para construir un juego de dominó interactivo utilizando HTML, CSS (Vanilla con un diseño premium y moderno) y JavaScript.

## User Review Required

> [!IMPORTANT]
> Se requiere confirmación sobre el tipo de juego inicial. El plan propone un juego de 2 jugadores (Usuario vs CPU). ¿Estás de acuerdo con este enfoque o prefieres multijugador local?

> [!IMPORTANT]
> También, ¿te gustaría que el juego tenga un límite de puntos (ej. el primero en llegar a 100 puntos) o que sea a una sola ronda?

## Open Questions

> [!NOTE]
> ¿Tienes alguna preferencia de colores para el diseño (ej. paleta oscura, neón, clásica)? Por defecto, usaré un estilo premium en modo oscuro con efectos de *glassmorphism*.

## Proposed Changes

### Interfaz y Estructura (HTML/CSS)

#### [NEW] index.html
Contendrá la estructura principal de la aplicación:
- Pantalla de inicio/menú.
- Área de juego (Mesa central, Mano del jugador, Mano de la CPU, Pozo/Boneyard).
- Marcador y mensajes de estado (turnos, ganador).

#### [NEW] css/styles.css
Implementará un diseño "Premium":
- Paleta de colores elegante en modo oscuro con acentos vibrantes.
- Efectos de *glassmorphism* (fondos translúcidos con desenfoque) para los paneles.
- Micro-animaciones para las interacciones (hover en las fichas, arrastrar/soltar).
- Estilos de las fichas de dominó (uso de CSS grid para los puntos/pips).

### Lógica del Juego (JavaScript)

#### [NEW] js/game.js
Lógica central:
- Generación y mezcla de las 28 fichas (doble blanco al doble 6).
- Distribución inicial (7 por jugador).
- Bucle de turnos (Jugador -> CPU).
- Lógica de la CPU (IA simple que juega la ficha de mayor valor posible o roba del pozo).
- Reglas de colocación en los extremos de la mesa.
- Condiciones de victoria (dominó, tranca/cierre de juego).
- Actualización dinámica del DOM.

## Verification Plan

### Manual Verification
- Cargar `index.html` en el navegador y verificar la estética "Premium".
- Jugar una partida completa verificando:
  - Solo se pueden jugar fichas válidas en los extremos correctos de la mesa.
  - La CPU juega automáticamente en su turno.
  - El robo del pozo funciona correctamente.
  - El final del juego detecta al ganador y calcula los puntos adecuadamente.

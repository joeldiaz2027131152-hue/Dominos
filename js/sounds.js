/**
 * DOMINÓ PREMIUM — Sistema de Sonidos
 * Usa Web Audio API para generar efectos sin archivos externos
 */
const SFX = (() => {
    let ctx = null;
    let enabled = true;

    function getCtx() {
        if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
    }

    function play(fn) {
        if (!enabled) return;
        try { fn(getCtx()); } catch(e) {}
    }

    // Colocar ficha — click seco
    function placeTile() {
        play(ctx => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(800, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.08);
            g.gain.setValueAtTime(0.3, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
            o.connect(g).connect(ctx.destination);
            o.start(); o.stop(ctx.currentTime + 0.1);
        });
    }

    // Robar ficha — swoosh suave
    function draw() {
        play(ctx => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(300, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.15);
            g.gain.setValueAtTime(0.2, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
            o.connect(g).connect(ctx.destination);
            o.start(); o.stop(ctx.currentTime + 0.2);
        });
    }

    // Pasar turno — boop bajo
    function pass() {
        play(ctx => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(200, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.15);
            g.gain.setValueAtTime(0.15, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
            o.connect(g).connect(ctx.destination);
            o.start(); o.stop(ctx.currentTime + 0.2);
        });
    }

    // Victoria — fanfare ascendente
    function win() {
        play(ctx => {
            const notes = [523, 659, 784, 1047];
            notes.forEach((freq, i) => {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = 'triangle';
                const t = ctx.currentTime + i * 0.15;
                o.frequency.setValueAtTime(freq, t);
                g.gain.setValueAtTime(0.25, t);
                g.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
                o.connect(g).connect(ctx.destination);
                o.start(t); o.stop(t + 0.3);
            });
        });
    }

    // Derrota — sonido descendente triste
    function lose() {
        play(ctx => {
            const notes = [400, 350, 300, 200];
            notes.forEach((freq, i) => {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = 'sine';
                const t = ctx.currentTime + i * 0.2;
                o.frequency.setValueAtTime(freq, t);
                g.gain.setValueAtTime(0.2, t);
                g.gain.exponentialRampToValueAtTime(0.01, t + 0.35);
                o.connect(g).connect(ctx.destination);
                o.start(t); o.stop(t + 0.35);
            });
        });
    }

    // CHUCHAZO — sirena épica con vibrato
    function chuchazo() {
        play(ctx => {
            // Sirena
            const o1 = ctx.createOscillator();
            const g1 = ctx.createGain();
            o1.type = 'sawtooth';
            o1.frequency.setValueAtTime(200, ctx.currentTime);
            o1.frequency.linearRampToValueAtTime(800, ctx.currentTime + 0.3);
            o1.frequency.linearRampToValueAtTime(200, ctx.currentTime + 0.6);
            o1.frequency.linearRampToValueAtTime(1000, ctx.currentTime + 0.9);
            g1.gain.setValueAtTime(0.2, ctx.currentTime);
            g1.gain.setValueAtTime(0.2, ctx.currentTime + 0.8);
            g1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.0);
            o1.connect(g1).connect(ctx.destination);
            o1.start(); o1.stop(ctx.currentTime + 1.0);

            // Impact bass
            const o2 = ctx.createOscillator();
            const g2 = ctx.createGain();
            o2.type = 'sine';
            o2.frequency.setValueAtTime(80, ctx.currentTime);
            g2.gain.setValueAtTime(0.4, ctx.currentTime);
            g2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
            o2.connect(g2).connect(ctx.destination);
            o2.start(); o2.stop(ctx.currentTime + 0.5);
        });
    }

    // CAPICÚ — cuerno de vikingo épico (Web Audio API)
    function capicu() {
        play(ctx => {
            const now = ctx.currentTime;
            
            // Un cuerno vikingo consiste en un tono bajo y resonante con armónicos.
            // Usamos dos osciladores de sierra (sawtooth) ligeramente desafinados
            // y los pasamos por un filtro de paso bajo (BiquadFilterNode) para suavizar
            // las frecuencias altas, dándole un timbre orgánico de viento metal.
            
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            
            osc1.type = 'sawtooth';
            osc1.frequency.setValueAtTime(105, now); // La2 (bajo)
            osc1.frequency.linearRampToValueAtTime(110, now + 1.2); // Pequeña subida de pitch
            
            osc2.type = 'sawtooth';
            osc2.frequency.setValueAtTime(105.8, now); // Desafinado ligeramente para grosor
            osc2.frequency.linearRampToValueAtTime(110.8, now + 1.2);
            
            filter.type = 'lowpass';
            filter.Q.setValueAtTime(3.5, now); // Resonancia
            filter.frequency.setValueAtTime(220, now);
            filter.frequency.exponentialRampToValueAtTime(420, now + 0.25); // Ataque de viento
            filter.frequency.exponentialRampToValueAtTime(180, now + 1.2); // Cierre
            
            // Curva de ganancia para simular el soplido del cuerno
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(0.38, now + 0.22); // Ataque
            gain.gain.setValueAtTime(0.38, now + 0.85); // Sostén
            gain.gain.exponentialRampToValueAtTime(0.001, now + 1.3); // Decaimiento suave
            
            // Conexiones
            osc1.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            
            // Empezar y parar
            osc1.start(now);
            osc2.start(now);
            osc1.stop(now + 1.4);
            osc2.stop(now + 1.4);

            // Segunda nota de adorno (quinta perfecta) para que suene más épico (Mi3 ~ 157.5 Hz)
            const osc3 = ctx.createOscillator();
            const gain3 = ctx.createGain();
            
            osc3.type = 'triangle'; // Más suave
            osc3.frequency.setValueAtTime(157.5, now + 0.12);
            osc3.frequency.linearRampToValueAtTime(162.5, now + 1.2);
            
            gain3.gain.setValueAtTime(0, now);
            gain3.gain.linearRampToValueAtTime(0.18, now + 0.32);
            gain3.gain.setValueAtTime(0.18, now + 0.85);
            gain3.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
            
            osc3.connect(filter); // Usamos el mismo filtro
            osc3.connect(gain3);
            gain3.connect(ctx.destination);
            
            osc3.start(now + 0.12);
            osc3.stop(now + 1.4);
        });
    }

    // CPU juega — click suave
    function cpuPlay() {
        play(ctx => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(600, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.06);
            g.gain.setValueAtTime(0.15, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);
            o.connect(g).connect(ctx.destination);
            o.start(); o.stop(ctx.currentTime + 0.08);
        });
    }

    function toggle() { enabled = !enabled; return enabled; }
    function isEnabled() { return enabled; }

    return { placeTile, draw, pass, win, lose, chuchazo, capicu, cpuPlay, toggle, isEnabled };
})();

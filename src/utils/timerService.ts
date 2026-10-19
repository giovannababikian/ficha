import { sounds } from './audio';

export interface TimerState {
  isActive: boolean;
  isPaused: boolean;
  isAlarming: boolean;
  totalSeconds: number;
  remainingSeconds: number;
  exerciseName?: string;
}

type Listener = (state: TimerState) => void;

class TimerService {
  private state: TimerState = {
    isActive: false,
    isPaused: false,
    isAlarming: false,
    totalSeconds: 0,
    remainingSeconds: 0,
    exerciseName: undefined,
  };

  private listeners = new Set<Listener>();
  private endTime: number | null = null;
  private pausedRemaining: number = 0;
  private intervalId: number | null = null;
  private alarmTimeoutId: number | null = null;
  private wakeLock: any = null;

  constructor() {
    if (typeof window !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange.bind(this));
    }
  }

  getState(): TimerState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private originalTitle = 'Ficha de Treino Minimalista';

  private notify() {
    this.listeners.forEach(fn => fn(this.state));

    if (typeof document !== 'undefined') {
      if (this.state.isAlarming) {
        document.title = '🔔 Pausa Concluída! • Ficha de Treino';
      } else if (this.state.isActive && !this.state.isPaused) {
        const m = Math.floor(this.state.remainingSeconds / 60);
        const s = this.state.remainingSeconds % 60;
        const time = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        document.title = `⏱️ (${time}) ${this.state.exerciseName || 'Descanso'} • Treino`;
      } else if (!this.state.isActive) {
        document.title = this.originalTitle;
      }
    }
  }

  private async requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !this.wakeLock) {
        this.wakeLock = await (navigator as any).wakeLock.request('screen');
        this.wakeLock.addEventListener('release', () => {
          this.wakeLock = null;
        });
      }
    } catch {
      // ignore
    }
  }

  private releaseWakeLock() {
    try {
      if (this.wakeLock) {
        this.wakeLock.release().catch(() => {});
        this.wakeLock = null;
      }
    } catch {
      // ignore
    }
  }

  private notifySystem(exerciseName?: string) {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('⏱️ Pausa Concluída!', {
          body: exerciseName ? `Hora da próxima série de: ${exerciseName}` : 'Descanso finalizado. Bom treino!',
          tag: 'rest-timer',
          silent: false,
        });
      }
    } catch {
      // ignore
    }
  }

  start(seconds: number, exerciseName?: string) {
    this.clearTimers();

    // Request notification permission if first interaction
    try {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    } catch {
      // ignore
    }

    sounds.playStart();
    this.requestWakeLock();

    const now = Date.now();
    this.endTime = now + seconds * 1000;
    this.pausedRemaining = seconds;

    this.state = {
      isActive: true,
      isPaused: false,
      isAlarming: false,
      totalSeconds: seconds,
      remainingSeconds: seconds,
      exerciseName,
    };
    this.notify();

    // Use 500ms interval for precision without excessive CPU wakeups
    this.intervalId = window.setInterval(() => {
      if (!this.endTime) return;
      const leftMs = this.endTime - Date.now();
      const leftSec = Math.max(0, Math.ceil(leftMs / 1000));

      if (leftSec !== this.state.remainingSeconds) {
        this.state = { ...this.state, remainingSeconds: leftSec };
        this.notify();
      }

      if (leftSec <= 0) {
        this.triggerAlarm();
      }
    }, 500);
  }

  pause() {
    if (!this.state.isActive || this.state.isPaused || this.state.isAlarming) return;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.pausedRemaining = this.state.remainingSeconds;
    this.releaseWakeLock();

    this.state = { ...this.state, isPaused: true };
    this.notify();
  }

  resume() {
    if (!this.state.isActive || !this.state.isPaused || this.state.isAlarming) return;
    this.requestWakeLock();

    this.endTime = Date.now() + this.pausedRemaining * 1000;
    this.state = { ...this.state, isPaused: false };
    this.notify();

    this.intervalId = window.setInterval(() => {
      if (!this.endTime) return;
      const leftMs = this.endTime - Date.now();
      const leftSec = Math.max(0, Math.ceil(leftMs / 1000));

      if (leftSec !== this.state.remainingSeconds) {
        this.state = { ...this.state, remainingSeconds: leftSec };
        this.notify();
      }

      if (leftSec <= 0) {
        this.triggerAlarm();
      }
    }, 500);
  }

  addTime(deltaSeconds: number) {
    if (!this.state.isActive || this.state.isAlarming) return;

    const newRemaining = Math.max(5, this.state.remainingSeconds + deltaSeconds);
    const newTotal = Math.max(newRemaining, this.state.totalSeconds + (deltaSeconds > 0 ? deltaSeconds : 0));

    if (!this.state.isPaused) {
      this.endTime = Date.now() + newRemaining * 1000;
    } else {
      this.pausedRemaining = newRemaining;
    }

    this.state = {
      ...this.state,
      remainingSeconds: newRemaining,
      totalSeconds: newTotal,
    };
    this.notify();
  }

  stop() {
    this.clearTimers();
    this.releaseWakeLock();
    this.state = {
      isActive: false,
      isPaused: false,
      isAlarming: false,
      totalSeconds: 0,
      remainingSeconds: 0,
      exerciseName: undefined,
    };
    this.notify();
  }

  private triggerAlarm() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.endTime = null;

    sounds.playRestAlarm3s();
    this.notifySystem(this.state.exerciseName);

    this.state = {
      ...this.state,
      remainingSeconds: 0,
      isAlarming: true,
    };
    this.notify();

    if (this.alarmTimeoutId) clearTimeout(this.alarmTimeoutId);
    this.alarmTimeoutId = window.setTimeout(() => {
      this.releaseWakeLock();
      this.state = {
        ...this.state,
        isActive: false,
        isAlarming: false,
      };
      this.notify();
    }, 3000);
  }

  private clearTimers() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.alarmTimeoutId) {
      clearTimeout(this.alarmTimeoutId);
      this.alarmTimeoutId = null;
    }
    this.endTime = null;
  }

  private handleVisibilityChange() {
    if (document.visibilityState === 'visible') {
      if (this.endTime && !this.state.isPaused && !this.state.isAlarming) {
        this.requestWakeLock();
        const leftMs = this.endTime - Date.now();
        const leftSec = Math.max(0, Math.ceil(leftMs / 1000));
        if (leftSec <= 0) {
          this.triggerAlarm();
        } else {
          this.state = { ...this.state, remainingSeconds: leftSec };
          this.notify();
        }
      }
    }
  }
}

export const timerService = new TimerService();
